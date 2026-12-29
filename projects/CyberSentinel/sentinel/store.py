"""One bounded SQLite store per workspace. Never open a database from a client path."""
import json
import re
import sqlite3
import threading
import time
from contextlib import contextmanager

LEVELS = ("Critical", "High", "Medium", "Low")
SOURCES = ("Files", "Sign-ins", "Network", "Behavior", "System")
STATES = ("Open", "Reviewing", "Resolved", "Expected")
ACTIVE = "status IN ('Open','Reviewing')"
SCHEMA = """
CREATE TABLE IF NOT EXISTS events(
    id INTEGER PRIMARY KEY AUTOINCREMENT, ts REAL NOT NULL, source TEXT NOT NULL,
    severity TEXT NOT NULL, title TEXT NOT NULL, detail TEXT NOT NULL,
    action TEXT NOT NULL, evidence TEXT NOT NULL, status TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS by_time ON events(ts DESC);
CREATE INDEX IF NOT EXISTS by_state ON events(status, severity);
CREATE TABLE IF NOT EXISTS history(
    event INTEGER REFERENCES events(id) ON DELETE CASCADE,
    ts REAL NOT NULL, status TEXT NOT NULL, note TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS history_event ON history(event);
CREATE TABLE IF NOT EXISTS config(k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS baseline(
    name TEXT PRIMARY KEY, size INTEGER, modified INTEGER, digest TEXT);
CREATE TABLE IF NOT EXISTS samples(
    ts REAL PRIMARY KEY, rx REAL, tx REAL, sockets INTEGER,
    changes INTEGER, failures INTEGER, cpu REAL);
"""


class Store:
    def __init__(self, path=":memory:"):
        self.lock = threading.RLock()
        self.db = sqlite3.connect(path, check_same_thread=False)
        self.db.row_factory = sqlite3.Row
        self.db.executescript("PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;" + SCHEMA)

    @contextmanager
    def transaction(self):
        with self.lock, self.db:
            yield self.db

    def rows(self, sql, params=()):
        with self.lock:
            return [dict(row) for row in self.db.execute(sql, params)]

    def scalar(self, sql, params=(), default=None):
        with self.lock:
            row = self.db.execute(sql, params).fetchone()
            return row[0] if row else default

    def get(self, key, default=None):
        raw = self.scalar("SELECT v FROM config WHERE k=?", (key,))
        return default if raw is None else json.loads(raw)

    def set(self, **kwargs):
        with self.transaction() as db:
            db.executemany("INSERT OR REPLACE INTO config VALUES (?,?)",
                           [(k, json.dumps(v)) for k, v in kwargs.items()])

    def add(self, source, severity, title, detail, action="", evidence=None, ts=None):
        status = "Logged" if severity == "Info" else "Open"
        with self.transaction() as db:
            return db.execute(
                "INSERT INTO events(ts,source,severity,title,detail,action,evidence,status) "
                "VALUES(?,?,?,?,?,?,?,?)",
                (time.time() if ts is None else ts, source, severity, title, detail,
                 action, json.dumps(evidence or {}), status)).lastrowid

    def case(self, ident):
        rows = self.rows("SELECT * FROM events WHERE id=?", (ident,))
        if not rows:
            return None
        row = rows[0]
        row["evidence"] = json.loads(row["evidence"])
        row["history"] = self.rows("SELECT ts,status,note FROM history WHERE event=? ORDER BY ts",
                                   (ident,))
        return row

    def update(self, ident, status, note):
        if status not in STATES:
            raise ValueError("Unknown status")
        with self.transaction() as db:
            changed = db.execute("UPDATE events SET status=? WHERE id=? AND severity!='Info'",
                                 (status, ident)).rowcount
            if changed:
                db.execute("INSERT INTO history VALUES(?,?,?,?)", (ident, time.time(), status, note))
            return changed

    def search(self, source="", severity="", status="", q="", page=0, limit=30):
        clauses, params = [], []
        for key, value in (("source", source), ("severity", severity), ("status", status)):
            if not value:
                continue
            if key == "status" and value == "Active":
                clauses.append(ACTIVE)
            elif key == "status" and value == "Alerts":
                clauses.append("severity!='Info'")
            else:
                clauses.append(key + "=?")
                params.append(value)
        # A displayed case reference always addresses exactly one event.
        ref = re.fullmatch(r"CS-([0-9]+)", q.strip(), re.IGNORECASE)
        if ref:
            clauses.append("id=?")
            params.append(ref.group(1).lstrip("0") or "0")
        elif q.strip():
            clauses.append("instr(lower(title||' '||detail||' '||id), lower(?)) > 0")
            params.append(q.strip())
        where = " WHERE " + " AND ".join(clauses) if clauses else ""
        with self.lock:
            total = self.scalar("SELECT COUNT(*) FROM events" + where, params)
            rows = self.rows("SELECT id,ts,source,severity,title,detail,status FROM events"
                             + where + " ORDER BY ts DESC,id DESC LIMIT ? OFFSET ?",
                             params + [limit, page * limit])
        return dict(rows=rows, total=total)

    def summary(self, hours=24, now=None):
        """Chart buckets align with the right edge of the selected rolling window."""
        now = now or time.time()
        since, step = now - hours * 3600, hours * 3600 / 48
        with self.lock:
            counts = self.rows("""
                SELECT CAST((ts-?)/? AS INTEGER) AS pos, count(*) AS events,
                sum(severity!='Info') AS alerts, sum(source='Files') AS files,
                sum(source='Sign-ins') AS logins
                FROM events WHERE ts BETWEEN ? AND ? GROUP BY pos""", (since, step, since, now))
            series = {key: [0]*48 for key in ("events", "alerts", "files", "logins")}
            for row in counts:
                for k in series:
                    series[k][min(row["pos"], 47)] += row[k]
            open_by_level = dict.fromkeys(LEVELS, 0)
            for row in self.rows("SELECT severity,count(*) AS n FROM events WHERE " +
                                 ACTIVE + " GROUP BY severity"):
                open_by_level[row["severity"]] = row["n"]
            recent = self.search(status="Alerts", limit=6)["rows"]
            return dict(now=now, since=since, series=series, levels=open_by_level,
                        recent=recent, files=self.scalar("SELECT count(*) FROM baseline"),
                        latest=self.scalar("SELECT coalesce(max(id),0) FROM events"))

    def prune(self):
        # Never silently discard an unresolved investigation.
        cutoff = time.time() - 30 * 86400
        with self.transaction() as db:
            db.execute("DELETE FROM events WHERE ts<? AND status IN ('Logged','Resolved','Expected')",
                       (cutoff,))
            db.execute("DELETE FROM samples WHERE ts<?", (time.time() - 86400,))

    def close(self):
        with self.lock:
            self.db.close()
