import sys
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8")

errors = []
warnings = []

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.on("console", lambda m: errors.append(f"console.{m.type}: {m.text}") if m.type == "error" else None)
    page.goto("http://localhost:5173/", wait_until="networkidle", timeout=30000)
    page.get_by_role("button", name="Enter IronHaven").last.click()
    page.wait_for_timeout(900)
    page.keyboard.press("Enter")
    page.wait_for_timeout(1200)
    page.keyboard.press("Escape")
    page.wait_for_timeout(1500)
    page.get_by_text("New runner").first.click()
    page.wait_for_timeout(2200)
    page.get_by_placeholder("YOUR NAME ON THE SHARD").fill("SMOKE")
    page.get_by_text("deploy to district").click()
    page.wait_for_timeout(6000)
    for _ in range(3):
        page.keyboard.press("Escape")
        page.wait_for_timeout(300)
    page.keyboard.press("KeyN")
    page.wait_for_timeout(400)
    canvas = page.locator("canvas").last
    b = canvas.bounding_box()
    if b:
        page.mouse.click(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
    page.wait_for_timeout(2500)

    body = page.inner_text("body")
    in_district = "dmg" in body or "m" in body
    print("in_district:", in_district)
    print("error_count:", len(errors))
    for e in errors[:20]:
        print("  ", e)
    browser.close()
