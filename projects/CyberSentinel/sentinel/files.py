"""Read-only file monitoring. The baseline and evidence live outside the selected tree."""
import hashlib
import os
import stat
import threading
import time
from pathlib import Path

MAX_FILES = 3000
MAX_SIZE = 32 * 1024**2
MAX_TOTAL = 512 * 1024**2
IGNORE = {".git", ".venv", "__pycache__", "node_modules", "$recycle.bin"}
REVIEW = "Compare the SHA-256 evidence with a trusted copy and confirm who made the change."
SCRIPT = {".cmd", ".bat", ".ps1", ".vbs", ".js", ".dll", ".exe", ".msi", ".scr"}


def linked(path):
    return path.is_symlink() or (hasattr(path, "is_junction") and path.is_junction())


def validate_folder(value, data):
    if not value or value.startswith(("//", "\\\\")) or not Path(value).is_absolute():
        raise ValueError("Choose an absolute path on a local drive.")
    path = Path(value)
    if os.name == "nt":
        import ctypes
        if ctypes.windll.kernel32.GetDriveTypeW(str(path.anchor)) != 3:
            raise ValueError("Choose a fixed local drive.")
    if any(linked(p) for p in [path, *path.parents]):
        raise ValueError("Choose a real folder, outside links and junctions.")
    path = path.resolve()
    if not path.is_dir() or path == path.parent or path == Path.home().resolve():
        raise ValueError("Choose a small existing subfolder, not a home or drive root.")
    if os.name == "nt":
        for key in ("SystemRoot", "ProgramFiles", "ProgramFiles(x86)", "ProgramData"):
            if os.getenv(key) and path.is_relative_to(Path(os.environ[key]).resolve()):
                raise ValueError("Do not monitor a system directory.")
    if data.is_relative_to(path) or (path.is_relative_to(data) and path != data / "Playground"):
        raise ValueError("Choose a folder separate from the app data and reports.")
    return path


def snapshot(root, old, force):
    result, skipped, unreadable = {}, set(), []
    total = 0
    if not root.is_dir() or any(linked(p) for p in [root, *root.parents]):
        raise OSError("Folder is missing or has become a link")
    for folder, dirs, names in os.walk(root, onerror=unreadable.append):
        base = Path(folder)
        dirs[:] = sorted(d for d in dirs if d.lower() not in IGNORE and not linked(base/d))
        for name in sorted(names):
            path = base / name
            rel = str(path.relative_to(root))
            if len(result) + len(skipped) >= MAX_FILES:
                raise ValueError("Over 3,000 entries. Select a smaller folder.")
            try:
                meta = path.lstat()
                if not stat.S_ISREG(meta.st_mode) or linked(path) or meta.st_size > MAX_SIZE:
                    skipped.add(rel)
                    continue
                total += meta.st_size
                if total > MAX_TOTAL:
                    raise ValueError("Over 512 MiB. Select a smaller folder.")
                version = (meta.st_size, meta.st_mtime_ns)
                if not force and old.get(rel, ())[:2] == version:
                    result[rel] = old[rel]
                    continue
                with path.open("rb") as stream:
                    digest = hashlib.file_digest(stream, "sha256").hexdigest()
                after = path.stat()
                if (after.st_size, after.st_mtime_ns) != version:
                    skipped.add(rel)
                    continue
                result[rel] = (*version, digest)
            except OSError:
                skipped.add(rel)
    if unreadable or not root.is_dir():
        raise OSError("Cannot read all subfolders. Prior baseline retained.")
    for rel in skipped & old.keys():
        result[rel] = old[rel]
    return result, len(skipped)


class FileMonitor:
    def __init__(self, store, data, emit):
        self.store, self.data, self.emit = store, data, emit
        self.lock = threading.RLock()
        self.wake = threading.Event()
        self.observer = None
        self.state = {"status": "Starting", "mode": "Polling", "skipped": 0}
        self.root = Path(store.get("folder", str(data / "Playground")))
        self.last_full = 0

    def observe(self):
        if self.observer:
            self.observer.stop()
            self.observer.join(timeout=3)
            self.observer = None
        self.state["mode"] = "Polling"
        try:
            from watchdog.events import FileSystemEventHandler
            from watchdog.observers import Observer
            wake = self.wake

            class Handler(FileSystemEventHandler):
                def on_any_event(self, event):
                    if event.event_type in {"created", "modified", "moved", "deleted"}:
                        wake.set()

            observer = Observer()
            observer.schedule(Handler(), str(self.root), recursive=True)
            observer.start()
            self.observer = observer
            self.state["mode"] = "Watchdog"
        except (ImportError, OSError, RuntimeError):
            pass  # A timed reconciliation still runs.

    def choose(self, value):
        path = validate_folder(value, self.data)
        with self.lock:
            if path == self.root:
                return self.scan(True)
            result, skipped = snapshot(path, {}, True)
            self._save(result, str(path))
            self.root = path
            self.last_full = time.monotonic()
            self.state.update(status="Monitoring", skipped=skipped, checked=time.time())
            self.observe()
            self.emit("System", "Info", "Watch folder selected",
                      f"New baseline captured for {len(result)} files.")
            return 0

    def _save(self, result, folder):
        import json
        with self.store.transaction() as db:
            db.execute("DELETE FROM baseline")
            db.executemany("INSERT INTO baseline VALUES(?,?,?,?)",
                           [(k, *v) for k, v in result.items()])
            db.execute("INSERT OR REPLACE INTO config VALUES('folder',?)", (json.dumps(folder),))

    def scan(self, force=False):
        with self.lock:
            try:
                validate_folder(str(self.root), self.data)
                old = {r["name"]: (r["size"], r["modified"], r["digest"])
                       for r in self.store.rows("SELECT * FROM baseline")}
                full = force or time.monotonic() - self.last_full > 300
                new, skipped = snapshot(self.root, old, full)
                initial = self.store.get("folder") is None
                changes = [] if initial else [
                    k for k in sorted(old.keys() | new.keys())
                    if old.get(k, (None,))[-1] != new.get(k, (None,))[-1]]
                if len(changes) >= 10:
                    self.emit("Files", "High", "Bulk file changes",
                              f"{len(changes)} paths changed in one scan.", REVIEW,
                              {"Count": len(changes), "Detailed records": min(len(changes), 100)})
                for name in changes[:100]:
                    kind = "created" if name not in old else "deleted" if name not in new else "modified"
                    level = "Medium" if kind == "deleted" else "Low"
                    if Path(name).suffix.lower() in SCRIPT:
                        level = "High" if kind != "created" else "Medium"
                    self.emit("Files", level, "File " + kind, name, REVIEW,
                              {"Previous SHA-256": old.get(name, ("Absent",))[-1],
                               "Current SHA-256": new.get(name, ("Absent",))[-1]})
                if initial or old != new:
                    self._save(new, str(self.root))
                if full:
                    self.last_full = time.monotonic()
                self.state.update(status="Monitoring", checked=time.time(), skipped=skipped)
                return len(changes)
            except (OSError, ValueError) as exc:
                self.state["status"] = str(exc) if isinstance(exc, ValueError) else "Folder unavailable"
                raise

    def stop(self):
        with self.lock:
            if self.observer:
                self.observer.stop()
                self.observer.join(timeout=3)
