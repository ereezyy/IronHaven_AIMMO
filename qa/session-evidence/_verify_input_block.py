import re
import sys
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8")
errs = []

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    page.on("pageerror", lambda e: errs.append(str(e)))
    page.on("console", lambda m: errs.append(f"console.{m.type}: {m.text}") if m.type == "error" else None)
    page.goto("http://localhost:5173/", wait_until="networkidle", timeout=30000)
    page.get_by_role("button", name="Enter IronHaven").last.click()
    page.wait_for_timeout(900)
    page.keyboard.press("Enter"); page.wait_for_timeout(1200)
    page.keyboard.press("Escape"); page.wait_for_timeout(1500)
    page.get_by_text("New runner").first.click(); page.wait_for_timeout(2000)
    page.get_by_placeholder("YOUR NAME ON THE SHARD").fill("GATE")
    page.get_by_text("deploy to district").click(); page.wait_for_timeout(4500)
    for _ in range(3):
        page.keyboard.press("Escape"); page.wait_for_timeout(350)
    page.keyboard.press("KeyN"); page.wait_for_timeout(350)

    def stamina():
        t = page.inner_text("body")
        m = re.search(r"STAMINA\s*\n?\s*(\d+)", t)
        return int(m.group(1)) if m else None

    s0 = stamina()
    # Open a blocking panel (quest log L), then hold sprint+forward.
    page.keyboard.press("KeyL"); page.wait_for_timeout(600)
    page.keyboard.down("ShiftLeft"); page.keyboard.down("KeyW")
    page.wait_for_timeout(2200)
    page.keyboard.up("KeyW"); page.keyboard.up("ShiftLeft")
    page.wait_for_timeout(300)
    s1 = stamina()
    print("stamina before:", s0, "after panel+Shift+W:", s1)
    if s0 is not None and s1 is not None:
        print("RESULT:", "BLOCKED (no drain)" if s1 >= s0 else "NOT BLOCKED (drained)")
    print("errors:", errs[-5:])
    browser.close()
