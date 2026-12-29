"""Read-only Windows Security telemetry. Do not request elevation or change audit policy."""
import os
import subprocess
import xml.etree.ElementTree as ET
from collections import defaultdict, deque
from datetime import datetime
from pathlib import Path


def decode_security_log(blob):
    # Redirected output varies across Windows consoles. Prefer a BOM when available.
    if blob.startswith((b"\xff\xfe", b"\xfe\xff")):
        return blob.decode("utf-16").strip()
    if b"\x00" in blob[:32]:
        return blob.decode("utf-16-le").strip()
    return blob.decode("utf-8-sig").strip()


def parse_events(xml):
    root = ET.fromstring(xml)
    for node in root.iter():
        node.tag = node.tag.split("}")[-1]
    found = []
    for event in root.findall("Event"):
        try:
            system = event.find("System")
            code = int(system.findtext("EventID"))
            when = system.find("TimeCreated").get("SystemTime")
            fields = {e.get("Name"): e.text or "" for e in event.findall("EventData/Data")}
            if code not in (4624, 4625) or fields.get("LogonType") not in {"2", "3", "7", "10", "11"}:
                continue
            account = fields.get("TargetUserName", "") or "(unknown)"
            if account.endswith("$") or account.upper().startswith(("DWM-", "UMFD-")):
                continue
            found.append(dict(id=int(system.findtext("EventRecordID")), code=code,
                              ts=datetime.fromisoformat(when).timestamp(),
                              user=account[:100], domain=fields.get("TargetDomainName", "")[:100],
                              ip=fields.get("IpAddress", "-")[:64], kind=fields["LogonType"]))
        except (AttributeError, TypeError, ValueError):
            continue
    return sorted(found, key=lambda row: row["id"])


class SignIns:
    def __init__(self, store, emit):
        self.store, self.emit = store, emit
        self.recent = defaultdict(deque)
        self.state = "Waiting" if os.name == "nt" else "Windows only"
        self.cursor = store.get("record", 0)

    def collect(self):
        if os.name != "nt":
            return
        exe = Path(os.environ["SystemRoot"]) / "System32" / "wevtutil.exe"
        query = "*[System[(EventID=4624 or EventID=4625) and TimeCreated[timediff(@SystemTime) <= 300000]]]"
        try:
            result = subprocess.run([str(exe), "qe", "Security", "/q:" + query, "/rd:true",
                                     "/c:256", "/f:xml", "/e:Events", "/uni:true"],
                                    capture_output=True, timeout=8, creationflags=subprocess.CREATE_NO_WINDOW)
            if result.returncode:
                self.state = "Unavailable · check Security log access"
                return
            raw = decode_security_log(result.stdout)
            events = parse_events(raw) if raw else []
            if events and events[-1]["id"] < self.cursor:
                self.cursor = 0
                self.recent.clear()
            self.process(events)
            self.state = "Reading · recent sample" if raw.count("<Event ") >= 256 else "Reading"
        except (OSError, UnicodeError, ET.ParseError, subprocess.TimeoutExpired):
            self.state = "Security log unavailable"

    def process(self, events):
        for e in events:
            if e["id"] <= self.cursor:
                continue
            self.cursor = e["id"]
            key = (e["domain"].casefold(), e["user"].casefold(), e["ip"])
            hits = self.recent[key]
            while hits and e["ts"] - hits[0] > 300:
                hits.popleft()
            who = f"{e['user']} · {e['ip'] if e['ip'] != '-' else 'Local'}"
            evidence = {"Event ID": e["code"], "Record": e["id"], "Logon type": e["kind"],
                        "Source": e["ip"], "Account": e["user"]}
            if e["code"] == 4625:
                hits.append(e["ts"])
                self.emit("Sign-ins", "Info", "Sign-in failed", who, "", evidence, e["ts"])
                if len(hits) in {5, 15}:
                    self.emit("Sign-ins", "High" if len(hits) >= 15 else "Medium",
                              "Repeated sign-in failures", who,
                              "Check for mistyped or stale credentials. Verify the source with the account owner.",
                              {**evidence, "Failures in 5 minutes": len(hits)}, e["ts"])
            else:
                if len(hits) >= 5:
                    self.emit("Sign-ins", "Critical", "Sign-in after repeated failures", who,
                              "Verify the successful sign-in and preceding failures with the user. "
                              "Escalate if the activity is unfamiliar.",
                              {**evidence, "Prior failures": len(hits)}, e["ts"])
                else:
                    self.emit("Sign-ins", "Info", "Sign-in succeeded", who, "", evidence, e["ts"])
                hits.clear()
        if events:
            self.store.set(record=self.cursor)
            self.recent = defaultdict(deque, {k: v for k, v in self.recent.items()
                                              if v and events[-1]["ts"] - v[-1] <= 300})
