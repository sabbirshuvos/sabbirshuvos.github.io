import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

from sentinel.engine import Engine
from sentinel.web import make_app


class AppTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.engine = Engine(Path(cls.tmp.name))
        cls.app = make_app(cls.engine, "test-only", 9876)
        cls.client = TestClient(cls.app, base_url="http://127.0.0.1:9876",
                                headers={"Authorization": "Bearer test-only"})

    @classmethod
    def tearDownClass(cls):
        cls.client.close()
        cls.app.state.demo.close()
        cls.engine.stop()
        cls.tmp.cleanup()

    def test_local_ui_assets(self):
        for name in ("app", "pages", "widgets", "icons"):
            res = self.client.get("/static/" + name + ".js")
            self.assertEqual(res.status_code, 200)
            self.assertIn("javascript", res.headers["content-type"])
        self.assertIn("বাংলা", self.client.get("/guide").text)
        self.assertEqual(self.client.get("/static/missing.js").status_code, 404)

    def test_missing_token(self):
        r = self.client.get("/api/live/overview", headers={"Authorization": ""})
        self.assertEqual(r.status_code, 401)

    def test_foreign_host_or_origin_blocked(self):
        for header in ({"Host": "external.invalid"}, {"Origin": "https://external.invalid"}):
            self.assertEqual(self.client.get("/api/live/events", headers=header).status_code, 403)

    def test_csp_and_no_store(self):
        r = self.client.get("/")
        self.assertEqual(r.status_code, 200)
        self.assertIn("frame-ancestors 'none'", r.headers["content-security-policy"])
        self.assertEqual(r.headers["cache-control"], "no-store")
        self.assertNotIn("test-only", r.text)

    def test_only_json_mutation(self):
        self.assertEqual(self.client.post("/api/live/scan", content="{}").status_code, 415)

    def test_windows_and_modes_validated(self):
        self.assertEqual(self.client.get("/api/demo/overview?hours=4").status_code, 400)
        self.assertEqual(self.client.get("/api/unknown/overview").status_code, 422)

    def test_isolation_and_decision(self):
        ident = self.client.post("/api/demo/scenario", json={}).json()["id"]
        path = f"/api/demo/events/{ident}"
        r = self.client.post(path, json={"status":"Reviewing", "note":"সময় যাচাই করেছি"})
        self.assertEqual(r.json()["history"][0]["note"], "সময় যাচাই করেছি")
        self.assertEqual(self.client.get(path).json()["status"], "Reviewing")
        self.assertEqual(self.client.get("/api/live/events").json()["total"], 0)
        self.assertEqual(self.client.post("/api/live/scenario", json={}).status_code, 404)

    def test_report_download(self):
        r = self.client.get("/api/demo/briefing")
        self.assertTrue(r.content.startswith(b"%PDF-"))

    def test_search_filters(self):
        r = self.client.get("/api/demo/events?severity=Critical&status=Alerts")
        self.assertGreater(r.json()["total"], 0)
        self.assertEqual(self.client.get("/api/demo/events", params={"q":"%_"}).json()["total"], 0)

    def test_case_reference_is_an_exact_match(self):
        result = self.client.get("/api/demo/events", params={"q": "cs-0001"}).json()
        self.assertEqual([row["id"] for row in result["rows"]], [1])
        self.assertEqual(self.client.get("/api/demo/events?q=CS-0000").json()["total"], 0)

    def test_data_views(self):
        for path in ["overview", "peers", "events"]:
            for mode in ["live", "demo"]:
                self.assertEqual(self.client.get("/api/"+mode+"/"+path).status_code, 200)

    def test_preferences(self):
        opts = dict(desktop=False, daily=False, email=False)
        self.assertEqual(self.client.post("/api/live/preferences", json=opts).status_code, 200)
        self.assertFalse(self.engine.store.get("daily"))

    def test_scan(self):
        self.assertEqual(self.client.post("/api/live/scan",json={}).json(), {"changes":0})
