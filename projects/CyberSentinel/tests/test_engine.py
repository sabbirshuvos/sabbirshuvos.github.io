import io
import os
import random
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch, Mock

from pypdf import PdfReader

from sentinel.behavior import Behavior
from sentinel.engine import Engine
from sentinel.files import validate_folder
from sentinel.notify import Alerts
from sentinel.report import report
from sentinel.signins import SignIns, parse_events, decode_security_log
from sentinel.store import Store


class FileTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.home = Path(self.tmp.name).resolve()
        self.engine = Engine(self.home / "private")
        self.monitor = self.engine.files
        self.path = self.monitor.root / "hello.txt"
        self.path.write_text("first")
        self.monitor.scan(True)

    def tearDown(self):
        self.engine.stop()
        self.tmp.cleanup()

    def test_initial_scan_is_quiet(self):
        self.assertEqual(self.engine.store.summary()["files"], 1)
        self.assertEqual(self.engine.store.search()["total"], 0)

    def test_create_edit_delete(self):
        other = self.path.with_name("test.md")
        other.write_text("demo")
        self.assertEqual(self.monitor.scan(), 1)
        other.write_text("changed")
        self.assertEqual(self.monitor.scan(), 1)
        case = self.engine.store.case(2)
        self.assertNotEqual(*case["evidence"].values())
        other.unlink()
        self.assertEqual(self.monitor.scan(), 1)
        self.assertEqual(self.engine.store.case(3)["severity"], "Medium")
        self.assertEqual(self.monitor.scan(), 0)

    def test_digest_catches_preserved_timestamp(self):
        meta = self.path.stat()
        self.path.write_text("other")
        os.utime(self.path, ns=(meta.st_atime_ns, meta.st_mtime_ns))
        self.assertEqual(self.monitor.scan(True), 1)
        self.assertEqual(self.path.read_text(), "other")

    def test_restart_uses_stored_baseline(self):
        self.engine.stop()
        self.path.write_text("after restart")
        self.engine = Engine(self.home / "private")
        self.assertEqual(self.engine.files.scan(True), 1)

    def test_rejects_unsafe_roots(self):
        for p in ["", ".", self.home, self.engine.data, self.engine.data / "Reports", Path.home()]:
            with self.assertRaises(ValueError):
                validate_folder(str(p), self.engine.data)

    def test_skipped_file_is_not_deleted(self):
        with patch("sentinel.files.MAX_SIZE", 1):
            self.assertEqual(self.monitor.scan(), 0)
            self.assertEqual(self.monitor.state["skipped"], 1)
            self.assertEqual(self.engine.store.summary()["files"], 1)

    def test_missing_root_does_not_erase_baseline(self):
        self.monitor.root.rename(self.home/"moved")
        with self.assertRaises((OSError, ValueError)):
            self.monitor.scan()
        self.assertEqual(self.engine.store.summary()["files"], 1)

    def test_new_folder_gets_fresh_baseline(self):
        other = self.home / "new"
        other.mkdir()
        (other/"safe").write_text("demo")
        self.monitor.choose(str(other))
        self.assertEqual(self.engine.store.search(status="Alerts")["total"], 0)
        self.assertEqual(self.engine.store.scalar("select name from baseline"), "safe")

    def test_bulk_alarm(self):
        for i in range(12):
            (self.path.parent/str(i)).write_text("sample")
        self.monitor.scan()
        self.assertEqual(self.engine.store.search(severity="High")["total"], 1)

    def test_daily_report_idempotent(self):
        self.engine.daily()
        self.engine.daily()
        self.assertEqual(len(list((self.engine.data/"Reports").glob("*.pdf"))), 1)

    def test_network_threshold_cooldown(self):
        self.engine.net.rate = (100, 12 * 1024**2)
        with patch.object(self.engine.net, "measure", return_value=True):
            self.engine.tick()
            self.engine.tick()
        self.assertEqual(self.engine.store.search(source="Network")["total"], 1)


def record(i, success=False, src="192.0.2.1", ts=None):
    return dict(id=i, ts=ts or i, code=4624 if success else 4625, user="Lab", domain="TEST",
                ip=src, kind="10")


class CorrelationTests(unittest.TestCase):
    def setUp(self):
        self.store = Store()
        self.auth = SignIns(self.store, self.store.add)

    def tearDown(self):
        self.store.close()

    def test_redirected_windows_log_encodings(self):
        xml = "<Events>পরীক্ষা</Events>"
        for codec in ("utf-16", "utf-16-le", "utf-8-sig", "utf-8"):
            self.assertEqual(decode_security_log(xml.encode(codec)), xml)

    def test_xml_with_namespace_and_reverse_order(self):
        def node(i):
            return f"""<Event xmlns="http://schemas.microsoft.com/win/2004/08/events/event">
            <System><EventID>4625</EventID><EventRecordID>{i}</EventRecordID>
            <TimeCreated SystemTime="2026-12-04T08:01:22.1100000Z"/></System>
            <EventData><Data Name="TargetUserName">Lab</Data>
            <Data Name="LogonType">2</Data></EventData></Event>"""
        rows = parse_events("<Events>"+node(13)+node(10)+"</Events>")
        self.assertEqual([r["id"] for r in rows], [10, 13])

    def test_severity_and_duplicate_suppression(self):
        batch = [record(i) for i in range(1,16)] + [record(16, True)]
        for _ in range(2):
            self.auth.process(batch)
        self.assertEqual(self.store.search(status="Alerts")["total"], 3)
        self.assertEqual(self.store.search(severity="Critical")["total"], 1)

    def test_different_origin_not_correlated(self):
        self.auth.process([record(i) for i in range(1,6)] + [record(6, True, "192.0.2.2")])
        self.assertEqual(self.store.search(severity="Critical")["total"], 0)

    def test_outside_window(self):
        self.auth.process([record(i) for i in range(1,6)] + [record(6, True, ts=310)])
        self.assertEqual(self.store.search(severity="Critical")["total"], 0)

    def test_synthetic_anomaly_and_cooldown(self):
        rng = random.Random(123)
        model = Behavior()
        history = [[rng.random()*10 for _ in range(6)] for _ in range(256)]
        unusual = [10000]*6
        self.assertFalse(model.score(history[:12], unusual, 1000))
        self.assertTrue(model.score(history, unusual, 1100))
        self.assertFalse(model.score(history, unusual, 1110))
        self.assertTrue(model.state["reason"])

    def test_forest_detects_outlier_with_nonuniform_baseline(self):
        rng = random.Random(123)
        model = Behavior()
        history = [[rng.lognormvariate(2,.8) for _ in range(6)] for _ in range(256)]
        self.assertFalse(model.score(history, [7]*6, 900))
        self.assertTrue(model.score(history, [10000]*6, 1100))
        self.assertEqual(model.state["reason"], "Isolation Forest")
        self.assertGreaterEqual(model.state["score"], .65)

    def test_report_redacts_private_fields(self):
        self.store.add("Files", "High", "File modified", "secretname.txt", evidence={"who": "alice"})
        self.store.update(1, "Reviewing", "Personal note")
        doc = PdfReader(io.BytesIO(report(self.store, 24)))
        self.assertEqual(len(doc.pages), 1)
        text = doc.pages[0].extract_text()
        self.assertIn("File modified", text)
        for name in ("secretname", "alice", "Personal note"):
            self.assertNotIn(name, text)

    def test_old_open_cases_survive_retention(self):
        ts = time.time()-45*86400
        self.store.add("Files", "Low", "File modified", "demo", ts=ts)
        self.store.add("System", "Info", "Test", "demo", ts=ts)
        self.store.prune()
        self.assertEqual(self.store.search()["total"], 1)
        self.assertEqual(self.store.summary()["levels"]["Low"], 1)

    def test_desktop_and_email_default(self):
        notifier = Alerts(self.store)
        notifier.tray = Mock()
        notifier.last_desktop = -60
        with patch("sentinel.notify.smtplib.SMTP_SSL") as smtp:
            notifier.notify("High", 12)
            notifier.notify("Critical", 13)
            notifier.tray.notify.assert_called_once()
            smtp.assert_not_called()
