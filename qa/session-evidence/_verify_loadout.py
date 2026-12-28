import sys
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8")

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    page.goto("http://localhost:5173/", wait_until="networkidle", timeout=30000)
    page.get_by_role("button", name="Enter IronHaven").last.click()
    page.wait_for_timeout(900)
    page.keyboard.press("Enter")
    page.wait_for_timeout(1200)
    page.keyboard.press("Escape")
    page.wait_for_timeout(1500)
    page.get_by_text("New runner").first.click()
    page.wait_for_timeout(2200)

    body = page.inner_text("body")
    print("CREATOR has 'starting weapon':", "starting weapon" in body.lower())

    # Pick Quantum Shotgun
    page.get_by_text("Quantum Shotgun").first.click()
    page.wait_for_timeout(300)
    page.get_by_placeholder("YOUR NAME ON THE SHARD").fill("LOADOUT")
    page.get_by_text("deploy to district").click()
    page.wait_for_timeout(4500)
    for _ in range(3):
        page.keyboard.press("Escape")
        page.wait_for_timeout(300)

    body2 = page.inner_text("body")
    for line in body2.splitlines():
        s = line.strip()
        if "dmg" in s or "ARMED" in s or "Shotgun" in s or "Pistol" in s or "Rifle" in s:
            print("  HUD:", repr(s))
    print("SHOTGUN EQUIPPED:", "Quantum Shotgun" in body2)
    browser.close()
