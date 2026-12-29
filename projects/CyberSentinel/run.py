"""Run the local server and optionally open it in a Windows app window."""
import argparse
import os
import secrets
import socket
import subprocess
import sys
import threading
import time
import webbrowser
from pathlib import Path

import uvicorn

from sentinel.engine import Engine, home
from sentinel.web import make_app


def show(url):
    if sys.platform == "win32":
        for key in ("ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"):
            path = Path(os.getenv(key, "")) / "Microsoft/Edge/Application/msedge.exe"
            if path.is_absolute() and path.is_file():
                try:
                    subprocess.Popen([str(path), "--app=" + url, "--window-size=1420,920"])
                    return
                except OSError:
                    pass
    webbrowser.open(url)


def make_tray(engine, server, url):
    if sys.platform != "win32":
        return None
    try:
        import pystray
        from PIL import Image
        image = Image.open(Path(__file__).parent / "static" / "app.ico")
        icon = pystray.Icon("CyberSentinel", image, "CyberSentinel",
                            pystray.Menu(pystray.MenuItem("Open dashboard", lambda: show(url), default=True),
                                         pystray.MenuItem("Quit monitoring",
                                                          lambda: setattr(server, "should_exit", True))))
        icon.run_detached()
        engine.alerts.tray = icon
        return icon
    except Exception:
        print("Tray unavailable. Use Ctrl+C in this window to stop.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--no-window", action="store_true", help="Skip launching the dashboard")
    parser.add_argument("--data-dir", type=Path, default=home(), help="Private local state directory")
    args = parser.parse_args()
    if not args.no_window and os.name == "nt":
        import ctypes
        mutex = ctypes.windll.kernel32.CreateMutexW
        mutex.restype = ctypes.c_void_p
        handle = mutex(None, False, "Local\\CyberSentinelDesktop-v1")
        if not handle or ctypes.windll.kernel32.GetLastError() == 183:
            print("Already running or unavailable. Open the dashboard via the tray icon.")
            return
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
        secret = secrets.token_urlsafe(32)
        engine = Engine(args.data_dir.resolve())
        app = make_app(engine, secret, port)
        cfg = uvicorn.Config(app, host="127.0.0.1", port=port, access_log=False, log_level="warning")
        server = uvicorn.Server(cfg)
        url = f"http://127.0.0.1:{port}/#{secret}"
        engine.start()
        icon = None

        def launch():
            for _ in range(300):
                if server.started:
                    show(url)
                    return
                time.sleep(.1)

        print("CyberSentinel  |  Local monitor   (Ctrl+C to stop)")
        print("Private dashboard link - do not share or commit:", url, flush=True)
        try:
            if not args.no_window:
                icon = make_tray(engine, server, url)
                threading.Thread(target=launch, daemon=True).start()
            server.run(sockets=[sock])
        finally:
            if icon:
                icon.stop()
            engine.stop()
            app.state.demo.close()


if __name__ == "__main__":
    from multiprocessing import freeze_support
    freeze_support()
    main()
