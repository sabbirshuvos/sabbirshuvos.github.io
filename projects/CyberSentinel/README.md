![CyberSentinel local endpoint monitoring](docs/cover.svg)

# CyberSentinel

[Open interactive demo](https://sabbirshuvos.github.io/cybersentinel/) · [Download Windows v1.1.0](https://sabbirshuvos.github.io/cybersentinel/CyberSentinel-v1.1.0-Windows.zip)

**A local Windows security monitor with an investigation queue.** Watch one folder, review sign-in patterns, see active TCP sessions and turn an alert into a documented decision.

[বাংলা সেটআপ গাইড](START-HERE-BN.html) · [Sample PDF](docs/sample-briefing.pdf) · [Detection rules](docs/detections.md) · [Security & privacy](SECURITY.md)

Built by **[Md. Sabbir Shuvo](https://github.com/sabbirshuvos)**. Designed for a personal Windows 11 machine and defensive security practice.

## Try a case in one minute

Download the project, extract it and open **docs/demo.html** in a modern browser. This self-contained demo needs no install, server, cloud API or sign-in. The embedded records are synthetic. All edits disappear on reload.

1. Choose **Incidents → Simulate alert**. The case shows eight failed sign-ins followed by a success.
2. Check the source, account, event ID and logon type. Save a note with status **Reviewing**.
3. Record what you would verify with the account owner. Mark it **Expected** only after confirming the activity.
4. Return to Overview to see the unresolved total change. Print a sample view or inspect the [redacted briefing](docs/sample-briefing.pdf).

## Navigate the dashboard

- Select **Events**, **Alerts** or **File events** to change the chart. On the Events chart, the contrasting tip of each bar counts the alerts already included in that bar. Hover or use the arrow keys to inspect a time interval.
- Select **Critical** to open the unresolved critical cases. The chart follows the time range. Open incident counts include all pending cases, even older ones.
- Press **Ctrl + K** to find an event or jump to a page. Search for `sync.ps1` or enter the full case reference shown in the inbox. Press **Esc** to close.
- Use the moon icon for dark mode and the rows icon beside **View queue** to fit more incidents on screen.

## Run on Windows

Use 64-bit Python 3.12 and a writable project folder. Double-click **Start-CyberSentinel.bat**. The first launch downloads Python packages into a project-specific virtual environment. Later launches reuse it. The launcher opens Microsoft Edge in an app window, with the default browser as a fallback. No Node.js, hosted database or API key is required.

For manual installation in PowerShell, run each line from the repository root.

~~~powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe run.py
~~~

Leave the console running. Reopen the dashboard with the tray icon. Choose **Quit monitoring** or press **Ctrl+C** in the console to stop. Closing a dashboard window alone does not stop collection. The app does not register a service or start at login.

**First live test.** Wait for File integrity to show Monitoring. Open `%LOCALAPPDATA%\CyberSentinel\Playground` with Win + R. Create a disposable text file, wait about ten seconds, edit it and save. Open the event and compare both SHA-256 values. Record an Expected decision. Use **Reports → Export PDF** to download the summary.

**Optional Windows build.** After the first setup, quit the app and run `Build-Windows.bat` to build an unsigned local application with PyInstaller. Keep the entire generated `dist\CyberSentinel` directory together. A signed installer is outside this release.

## What runs locally

| Component | Function | Evidence or output |
| --- | --- | --- |
| File integrity | Watchdog events, timed rescans and SHA-256 comparison | Created, modified, deleted and bulk-change alerts |
| Windows log reader | Read recent 4624 and 4625 records when permitted | Account, source, timestamp and logon type |
| Network monitor | Aggregate bytes and established TCP metadata | Live rates, process and peer snapshot |
| Behavior AI | Local Isolation Forest and a separate multi-signal rule | Outlier score, observed values and baseline medians |
| Incident queue | Filter, investigate, annotate and reopen findings | Timestamped decision history in SQLite |
| Notifications | Windows tray and optional SMTP over TLS | High and critical alerts with rate limits |
| Reports | On-demand and automatic daily generation | A one-page PDF without raw paths, addresses, account names or notes |

The dashboard offers light and dark themes and a compact layout. The server binds only to loopback. The installed demo uses a separate in-memory database. Switching to Demo leaves real collection running in the background. Use the standalone HTML file when you want zero collection.

## Architecture

~~~mermaid
flowchart TD
    A["Folder + Windows events"] --> C["Detection rules"]
    B["Local network + CPU counters"] --> D["Isolation Forest"]
    B --> C
    D --> E["Event writer"]
    C --> E
    E --> F["Private SQLite database"]
    E --> G["Opt-in mail / tray"]
    F --> H["FastAPI on loopback"]
    H --> I["Dashboard and case notes"]
    F --> J["PDF briefing"]
~~~

- [Collectors and scheduler](sentinel/engine.py) coordinate independent workers with bounded sampling.
- [Local API](sentinel/web.py) validates the host, origin, request type and per-launch bearer token.
- [Browser interface](static/pages.js) uses native JavaScript modules, SVG, local fonts and icons. No frontend build is needed.
- [Training data](sentinel/demo.py) stays separate from the workstation database.

## Tests

Use **Run-Tests.bat** after setup, or run the following commands in the Python environment.

~~~sh
python -m pip install -r requirements-dev.txt
python -m unittest discover -v
~~~

Optional UI checks use Node.js 22+. The showcase generator writes only synthetic data to the two demo artifacts.

~~~sh
python tools/showcase.py
node --test tests/ui.mjs
~~~

For the optional browser smoke test in a development environment, install Playwright and Chromium, then run `python tests/ui_smoke.py`. It uses a temporary data folder and captures only demo views. When this project is at the root of its own public repository, the included workflow runs the Python and JavaScript tests on Linux and Windows, with the browser check on Linux. Inspect the **sample-screenshots** artifact after a successful workflow run. The workflow skips private repositories to avoid using private runner quotas.

## Scope and limitations

Monitoring provides leads for a human reviewer. It cannot establish that a person is malicious, block an attack, recover a deleted file or replace endpoint protection. Collection is best effort. A disabled audit policy, permissions, an unavailable folder or activity between samples can leave gaps. Read [the limits and detection logic](docs/detections.md) before interpreting a quiet dashboard.

## Credits and references

- Windows event schema and query syntax from [Microsoft 4624](https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4624), [4625](https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4625) and [wevtutil](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/wevtutil).
- [Scikit-learn Isolation Forest](https://scikit-learn.org/stable/modules/generated/sklearn.ensemble.IsolationForest.html), [psutil](https://psutil.readthedocs.io/), [Watchdog](https://pypi.org/project/watchdog/) and [pystray](https://pystray.readthedocs.io/).
- Bundled [Lucide icons](licenses/Lucide.txt), [Inter](licenses/Inter.txt), [Space Grotesk](licenses/SpaceGrotesk.txt) and [DM Mono](licenses/DMMono.txt) retain their respective notices.
