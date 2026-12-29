"""Session-only synthetic teaching data, isolated from the real workspace."""
import math
import random
import time

from .behavior import Behavior
from .store import Store

SCENARIOS = [
    ("Sign-ins", "Critical", "Sign-in after repeated failures", "lab-user · 192.0.2.14",
     "Confirm the sign-in with the owner and review preceding failures. Escalate if unrecognized.",
     {"Event ID": 4624, "Prior failures": 8, "Source": "192.0.2.14", "Logon type": 10}),
    ("Files", "High", "File modified", "Automation / sync.ps1",
     "Compare with a trusted copy and check the release log.",
     {"Previous SHA-256": "aa42b11d"*8, "Current SHA-256": "cbfe0211"*8}),
    ("Network", "Medium", "High outbound throughput", "Upload activity exceeded the local threshold",
     "Check sync clients and scheduled backups before escalating.", {"Upload": "13.4 MiB/s"}),
    ("Behavior", "Medium", "Unusual activity pattern", "Largest baseline deviation: TCP sessions",
     "Review network activity and recent file changes for a shared cause.", {"Isolation score": .701}),
    ("Files", "Low", "File created", "Workspace / release-notes.md",
     "Check whether this file belongs to a planned update.", {"Current SHA-256": "002cdae0"*8}),
    ("Sign-ins", "High", "Repeated sign-in failures", "demo-account · 198.51.100.6",
     "Check whether a stored sign-in on another device is stale.", {"Failures in 5 minutes": 15}),
    ("Files", "Medium", "File deleted", "Finance / draft.csv",
     "Check with the author and review the last known backup.", {"Current SHA-256": "Absent"}),
]
PEERS = [dict(process=name, peer=ip, port=port, pid=pid) for name, ip, port, pid in (
    ("Browser.exe", "192.0.2.22", 443, 4820), ("Calendar.exe", "198.51.100.10", 443, 1452),
    ("Sync.exe", "203.0.113.16", 443, 2136), ("Mail.exe", "192.0.2.44", 993, 6318),
    ("Code.exe", "198.51.100.40", 443, 7680))]


def scenario(db, idx, ts=None):
    return db.add(*SCENARIOS[idx % len(SCENARIOS)], ts=ts)


def seed():
    db = Store()
    rng = random.Random(23)
    now = time.time()
    activity = [8, 6, 9, 13, 12, 11, 19, 13, 9, 10, 15, 24, 22, 18, 15, 17, 14,
                18, 30, 37, 24, 21, 14, 12, 17, 19, 15, 19, 24, 27, 29, 22, 16, 18,
                21, 43, 36, 29, 26, 24, 31, 22, 16, 14, 20, 21, 17, 26]
    for i, volume in enumerate(activity):
        start = now - (48-i)*1800
        for _ in range(volume):
            key = rng.choice(["Sign-ins", "Files", "Files", "Sign-ins", "System"])
            title = {"Sign-ins": "Sign-in succeeded", "Files": "Integrity verified",
                     "System": "Collector checked"}[key]
            db.add(key, "Info", title, "Synthetic sample", ts=start+rng.uniform(40, 1700))
        if i > 44:
            continue
        for _ in range(int((volume / 13)**2 * rng.random())):
            ident = scenario(db, rng.randrange(1, 7), start+rng.uniform(40, 1700))
            if ident % 4:
                with db.transaction() as conn:
                    conn.execute("UPDATE events SET status='Resolved' WHERE id=?", (ident,))
                    conn.execute("INSERT INTO history SELECT id,ts+32,'Resolved',? FROM events "
                                 "WHERE id=?", ("Verified in the training scenario.", ident))
    for i in reversed(range(7)):
        scenario(db, i, now - (i*i*101 + i*122 + 84))
    model = Behavior()
    train = []
    with db.transaction() as conn:
        for i in range(180):
            rx = 1276000 * (1.25 + .52*math.sin(i*.28) + rng.random()*.9)
            tx = rx * rng.uniform(.15, .45)
            train.append([int(rx), int(tx), len(PEERS), rng.randrange(3), 0, rng.randrange(5, 40)])
            conn.execute("INSERT INTO samples VALUES(?,?,?,?,?,?,?)", (now-(179-i)*5, *train[-1]))
    model.score(train[:-1], train[-1], now)
    return db, dict(folder="Demo / Workspace", file={"mode": "Simulation", "status": "Sample",
                    "skipped": 0, "checked": now}, auth="Sample", network="Sample",
                    connections=len(PEERS), rate=train[-1][:2], model=model.state,
                    tray=False, smtp=False, email=False, desktop=False, daily=False,
                    last="Demo only", reports="In memory", mail="Disabled")
