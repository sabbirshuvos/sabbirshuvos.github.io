"""One-page redacted briefing. No paths, user names, network addresses or analyst notes."""
import io
from datetime import datetime

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen.canvas import Canvas

from .store import LEVELS


def stamp(ts):
    return datetime.fromtimestamp(ts).strftime("%d %b %Y, %H:%M")


def report(store, hours, demo=False):
    with store.lock:
        data = store.summary(hours)
        recent = store.rows("SELECT id,title,severity,ts,status FROM events WHERE ts>=? "
                            "AND severity!='Info' ORDER BY ts DESC,id DESC LIMIT 10", (data["since"],))
    buf = io.BytesIO()
    c = Canvas(buf, pagesize=A4)
    c.setTitle("CyberSentinel | Security briefing")
    c.setAuthor("CyberSentinel")
    ink, dim, accent = "#191b1d", "#585d64", "#795106"
    colors = ["#b42724", "#ab470a", "#876100", "#516476"]

    def label(x, y, value, size=10, color=ink, bold=False):
        c.setFillColor(HexColor(color))
        c.setFont("Helvetica-Bold" if bold else "Helvetica", size)
        c.drawString(x, y, str(value))

    def box(x, y, w, h, color, radius=0):
        c.setFillColor(HexColor(color))
        c.roundRect(x, y, w, h, radius, fill=1, stroke=0)

    box(0, 707, 596, 136, ink)
    box(0, 707, 596, 4, "#ffcf42")
    label(36, 807, "CYBERSENTINEL     /     ENDPOINT MONITORING", 10, "#ffcf42", True)
    label(445, 807, "DEMO DATA" if demo else "LOCAL DATA", 10, "#ffcf42", True)
    label(36, 765, "Security briefing", 28, "#ffffff", True)
    label(36, 736, f"{stamp(data['since'])}   to   {stamp(data['now'])}    |    Local time", 10, "#e4e6e7")
    stats = [("EVENTS", sum(data["series"]["events"])), ("ALERTS", sum(data["series"]["alerts"])),
             ("OPEN / ALL TIME", sum(data["levels"].values()))]
    for i, (key, val) in enumerate(stats):
        x = 36 + i*178
        box(x, 611, 166, 71, "#f3f4f2", 8)
        label(x+14, 659, key, 9, dim, True)
        label(x+14, 626, f"{val:,}", 24, ink, True)
    label(36, 577, "Unresolved incidents by severity", 14, ink, True)
    label(36, 558, "Includes all open and reviewing cases, even outside the selected period.", 9, dim)
    for i, (key, color) in enumerate(zip(LEVELS, colors)):
        x = 36 + i * 132
        box(x, 520, 4, 20, color, 2)
        label(x+11, 526, f"{key}    {data['levels'][key]}", 11, color, True)
    label(36, 480, f"Latest alerts in the last {hours} hours", 14, ink, True)
    box(36, 437, 522, 28, ink, 3)
    for x, name in zip((45, 100, 202, 398, 477), ("CASE", "TIME", "FINDING", "PRIORITY", "STATE")):
        label(x, 447, name, 8, "#ffffff", True)
    if not recent:
        label(45, 409, "No alerts recorded in the selected period.", 10, dim)
    for i, row in enumerate(recent):
        y = 416 - i*28
        if i % 2 == 0:
            box(36, y-7, 522, 28, "#f7f7f5")
        label(45, y, "CS-" + str(row["id"]).zfill(4), 8, dim)
        label(100, y, datetime.fromtimestamp(row["ts"]).strftime("%d %b %H:%M"), 9)
        label(202, y, row["title"][:37], 9, ink, True)
        label(398, y, row["severity"], 9, colors[LEVELS.index(row["severity"])], True)
        label(477, y, row["status"], 9)
    box(36, 83, 522, 53, "#fff6d9", 6)
    label(49, 115, "Review before escalation", 10, accent, True)
    label(49, 98, "A detection is a lead. Confirm the evidence and record your decision in the incident history.", 9, ink)
    label(36, 49, "Synthetic training scenario" if demo else "Private summary  /  Specific evidence omitted", 9, dim)
    label(466, 49, "CyberSentinel   1 / 1", 9, dim)
    c.showPage()
    c.save()
    return buf.getvalue()
