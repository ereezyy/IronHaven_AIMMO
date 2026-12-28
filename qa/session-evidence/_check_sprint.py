import re
import sys
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8")

with sync_playwright() as p:
    browser = p.chromium.launch(headless=False)
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    page.goto("http://localhost:5173/", wait_until="networkidle", timeout=30000)
    page.get_by_role("button", name="Enter IronHaven").last.click()
    page.wait_for_timeout(900)
    page.keyboard.press("Enter")
    page.wait_for_timeout(1200)
    page.keyboard.press("Escape")
    page.wait_for_timeout(1500)
    page.get_by_text("New runner").first.click()
    page.wait_for_timeout(2000)
    page.get_by_placeholder("YOUR NAME ON THE SHARD").fill("SPRINT")
    page.get_by_text("deploy to district").click()
    page.wait_for_timeout(4500)
    for _ in range(3):
        page.keyboard.press("Escape")
        page.wait_for_timeout(350)
    page.keyboard.press("KeyN")
    page.wait_for_timeout(350)

    def stamina():
        t = page.inner_text("body")
        m = re.search(r"STAMINA\s*\n?\s*(\d+)", t)
        return int(m.group(1)) if m else None

    s0 = stamina()
    print("STAMINA before:", s0)

    page.keyboard.down("ShiftLeft")
    page.keyboard.down("KeyW")
    page.wait_for_timeout(2500)
    page.keyboard.up("KeyW")
    page.keyboard.up("ShiftLeft")
    page.wait_for_timeout(300)

    s1 = stamina()
    print("STAMINA after Shift+W 2.5s:", s1)

    if s0 is not None and s1 is not None:
        print("SPRINT DRAINED" if s1 < s0 else "NO DRAIN (sprint not registering)")
    browser.close()
