import sys
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8")
page_errors = []
console_errs = []

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    page.on("pageerror", lambda e: page_errors.append(str(e)))
    page.on("console", lambda m: console_errs.append(f"{m.type}: {m.text}") if m.type == "error" else None)

    page.goto("http://localhost:5173/", wait_until="networkidle", timeout=30000)
    page.get_by_role("button", name="Enter IronHaven").last.click()
    page.wait_for_timeout(900)
    page.keyboard.press("Enter")
    page.wait_for_timeout(1200)
    page.keyboard.press("Escape")
    page.wait_for_timeout(1500)
    page.get_by_text("New runner").first.click()
    page.wait_for_timeout(2000)
    page.get_by_placeholder("YOUR NAME ON THE SHARD").fill("COMBAT")
    page.get_by_text("deploy to district").click()
    page.wait_for_timeout(4000)

    # Engage pointer lock on the game canvas
    canvas = page.locator("canvas").last
    box = canvas.bounding_box()
    cx = box["x"] + box["width"] / 2
    cy = box["y"] + box["height"] / 2
    page.mouse.click(cx, cy)
    page.wait_for_timeout(600)
    locked = page.evaluate("() => !!document.pointerLockElement")
    print("POINTER LOCKED:", locked)

    # Move forward and fire repeatedly
    page.keyboard.down("KeyW")
    for _ in range(6):
        page.mouse.click(cx, cy)
        page.wait_for_timeout(350)
    page.keyboard.up("KeyW")
    page.wait_for_timeout(800)

    body = page.inner_text("body")
    print("KILLS shown:", "KILLS" in body)
    # find kills value and objective
    for line in body.splitlines():
        s = line.strip()
        if "Drop a body" in s or "KILLS" in s or "0/1" in s:
            print("  ->", repr(s))

    print("PAGE_ERRORS:", page_errors[-8:])
    print("CONSOLE errors:", console_errs[-8:])
    browser.close()
