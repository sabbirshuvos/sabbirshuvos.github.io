"""Optional interactive browser check. Capture synthetic pages only. Run from repository root."""
import re
import subprocess
import sys
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright


def main():
    with tempfile.TemporaryDirectory() as work, sync_playwright() as pw:
        process = subprocess.Popen([sys.executable, "-u", "run.py", "--no-window", "--data-dir", work],
                                   stdout=subprocess.PIPE, text=True)
        try:
            for line in process.stdout:
                if "Private dashboard link" in line:
                    url = re.search(r"http://127\.0\.0\.1:\d+/#\S+", line).group()
                    break
            else:
                raise RuntimeError("Local server failed to start")
            browser = pw.chromium.launch()
            page = browser.new_page(viewport={"width": 1440, "height": 1080})
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(url)
            page.locator('#top [data-action="demo"]').click()
            page.get_by_text("Demo data", exact=True).wait_for()
            out = Path("screenshots")
            out.mkdir(exist_ok=True)
            page.screenshot(path=out/"overview.png", full_page=True)
            page.get_by_role("button", name="Sign-in after repeated failures").first.click()
            page.locator("#state").select_option("Reviewing")
            page.locator("#note").fill("Reviewing sample evidence with owner.")
            page.get_by_role("button", name="Save decision").click()
            page.get_by_text("Decision saved").wait_for()
            page.screenshot(path=out/"case.png")
            page.keyboard.press("Escape")
            page.locator('#top [data-action="theme"]').click()
            page.locator('nav [data-page="network"]').click()
            page.get_by_text("Browser.exe", exact=True).wait_for()
            page.screenshot(path=out/"network.png")
            page.set_viewport_size({"width": 390, "height": 844})
            page.locator('#top [data-action="demo"]').click()
            page.get_by_role("heading", name="Security overview").wait_for()
            page.screenshot(path=out/"mobile.png", full_page=True)
            page.goto((Path("docs")/"demo.html").resolve().as_uri())
            page.get_by_text("Demo data", exact=True).wait_for()
            page.locator('[data-level="Critical"]').click()
            page.locator('#matches tr[data-case]').first.wait_for()
            assert page.locator('select[name="severity"]').input_value() == "Critical"
            page.keyboard.press("Control+k")
            page.locator("#lookup").fill("CS-0001")
            page.locator('#suggestions [data-case="1"]').wait_for()
            page.keyboard.press("Enter")
            page.locator("#drawer[open]").wait_for()
            assert "CS-0001" in page.locator("#drawer").inner_text()
            assert not errors, errors
            print("Dashboard, case review, mobile layout and offline demo loaded.")
            browser.close()
        finally:
            process.terminate()
            process.wait(timeout=20)


if __name__ == "__main__":
    main()
