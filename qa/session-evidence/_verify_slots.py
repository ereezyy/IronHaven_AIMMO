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
    page.get_by_placeholder("YOUR NAME ON THE SHARD").fill("SLOTS")
    page.get_by_text("deploy to district").click()
    page.wait_for_timeout(4500)
    for _ in range(3):
        page.keyboard.press("Escape")
        page.wait_for_timeout(300)
    page.keyboard.press("KeyN")
    page.wait_for_timeout(300)
    canvas = page.locator("canvas").last
    b = canvas.bounding_box()
    page.mouse.click(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
    page.wait_for_timeout(600)

    def weapon_line():
        t = page.inner_text("body")
        for line in t.splitlines():
            s = line.strip()
            if "dmg" in s:
                return s
        return None

    print("slot 1 (default):", weapon_line())
    for digit, label in [("Digit2", "slot 2"), ("Digit3", "slot 3"), ("Digit4", "slot 4")]:
        page.keyboard.press(digit)
        page.wait_for_timeout(400)
        print(f"{label}:", weapon_line())
    browser.close()
