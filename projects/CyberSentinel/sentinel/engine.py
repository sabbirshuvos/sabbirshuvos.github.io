"""Background collectors and the local control plane."""
import logging
import os
import threading
import time
from datetime import date
from pathlib import Path

import psutil

from .behavior import Behavior
from .files import FileMonitor
from .network import Network
from .notify import Alerts, mail_ready
from .report import report
from .signins import SignIns
from .store import Store

LOG = logging.getLogger("cybersentinel")


def home():
    return (Path(os.environ.get("LOCALAPPDATA", Path.home() / ".local" / "share"))
            / "CyberSentinel").resolve()


class Engine:
    def __init__(self, data):
        self.data = data.resolve()
        self.data.mkdir(mode=0o700, parents=True, exist_ok=True)
        for name in ["Playground", "Reports"]:
            (data / name).mkdir(exist_ok=True)
        self.store = Store(data / "sentinel.sqlite3")
        self.stop_event = threading.Event()
        self.workers = []
        self.alerts = Alerts(self.store)
        self.files = FileMonitor(self.store, self.data, self.emit)
        self.net = Network()
        self.auth = SignIns(self.store, self.emit)
        self.model = Behavior()
        self.limits = threading.Lock()
        self.counts = [0, 0]
        self.report_state = "Waiting"
        self.last_model = 0

    def emit(self, source, severity, title, detail, action="", evidence=None, ts=None):
        ident = self.store.add(source, severity, title, detail, action, evidence, ts)
        with self.limits:
            if source == "Files" and title != "Bulk file changes":
                self.counts[0] += 1
            if title == "Sign-in failed":
                self.counts[1] += 1
        self.alerts.notify(severity, ident)
        return ident

    def start(self):
        self.store.prune()
        self.emit("System", "Info", "Monitor started", "Local collectors are starting.")
        for fn in [self._watch, self._metrics, self._security, self._schedule]:
            worker = threading.Thread(target=fn, daemon=True)
            self.workers.append(worker)
            worker.start()

    def stop(self):
        self.stop_event.set()
        self.files.wake.set()
        for worker in self.workers:
            worker.join(timeout=12)
        self.files.stop()
        if not any(w.is_alive() for w in self.workers):
            self.store.close()

    def _watch(self):
        first = True
        while not self.stop_event.is_set():
            try:
                self.files.scan(first)
                if first:
                    with self.files.lock:
                        self.files.observe()
                    first = False
            except (ValueError, OSError):
                pass
            except Exception:
                self.files.state["status"] = "Scan failed"
                LOG.exception("File collector")
            self.files.wake.wait(5)
            self.files.wake.clear()
            self.stop_event.wait(.45)

    def _security(self):
        while not self.stop_event.is_set():
            try:
                self.auth.collect()
            except Exception:
                self.auth.state = "Reader unavailable"
                LOG.exception("Sign-in reader")
            self.stop_event.wait(15)

    def tick(self):
        if not self.net.measure():
            return
        now = time.time()
        with self.limits:
            changes, failures = self.counts
            self.counts = [0, 0]
        vector = [*self.net.rate, self.net.total, changes, failures, psutil.cpu_percent()]
        rows = self.store.rows("SELECT rx,tx,sockets,changes,failures,cpu FROM samples "
                               "WHERE ts>? ORDER BY ts DESC LIMIT 360", (now - 3600,))
        with self.store.transaction() as db:
            db.execute("INSERT INTO samples VALUES(?,?,?,?,?,?,?)", (now, *vector))
        if self.net.rate[1] >= 10*1024**2 and now - self.net.last_high > 300:
            self.net.last_high = now
            self.emit("Network", "Medium", "High outbound throughput",
                      "Upload rate reached 10 MiB/s or more.",
                      "Check ongoing backups, calls and sync clients. Confirm the transfer was expected.",
                      {"Bytes per second": self.net.rate[1]})
        if self.model.score([list(r.values()) for r in rows], vector, now):
            state = self.model.state
            self.emit("Behavior", "Medium", "Unusual activity pattern",
                      "Largest baseline deviation: " + state["signals"][0]["name"],
                      "Compare the sample with your usual workload. Check nearby alerts and scheduled tasks.",
                      {"Trigger": state["reason"], "Isolation score": state["score"], "Observations": state["size"],
                       **{s["name"]: s["value"] for s in state["signals"]}})

    def _metrics(self):
        while not self.stop_event.is_set():
            try:
                self.tick()
            except Exception:
                LOG.exception("Network or model sampling")
                self.model.state["status"] = "Collector unavailable"
            self.stop_event.wait(5)

    def daily(self):
        today = date.today().isoformat()
        output = self.data / "Reports" / ("Briefing-" + today + ".pdf")
        if self.store.get("daily", True) and self.store.get("last_report") != today:
            tmp = output.with_suffix(".tmp")
            tmp.write_bytes(report(self.store, 24))
            tmp.replace(output)
            self.store.set(last_report=today)
            for old in output.parent.glob("Briefing-????-??-??.pdf"):
                if time.time()-old.stat().st_mtime > 30 * 86400:
                    old.unlink()
        self.report_state = self.store.get("last_report", "Waiting")

    def _schedule(self):
        while not self.stop_event.wait(60):
            try:
                self.daily()
                self.store.prune()
            except Exception:
                self.report_state = "Report unavailable"
                LOG.exception("Scheduled maintenance")

    def status(self):
        return dict(folder=str(self.files.root), file=dict(self.files.state),
                    auth=self.auth.state, network=self.net.state, connections=self.net.total,
                    model=dict(self.model.state), rate=self.net.rate,
                    desktop=self.store.get("desktop", True), tray=bool(self.alerts.tray),
                    daily=self.store.get("daily", True), last=self.report_state,
                    email=self.store.get("email", False), smtp=mail_ready(),
                    mail=self.alerts.mail_state, reports=str(self.data / "Reports"))
