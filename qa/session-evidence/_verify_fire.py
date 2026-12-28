import sys
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8")
page_errors = []
console_errs = []

with sync_playwright() as p:
    browser = p.chromium.launch(headless=False)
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
    page.get_by_placeholder("YOUR NAME ON THE SHARD").fill("FIRE")
    page.get_by_text("deploy to district").click()
    page.wait_for_timeout(4500)
    # Dismiss every onboarding gate: cutscene, coach tip, controls card, resume.
    for _ in range(3):
        page.keyboard.press("Escape")
        page.wait_for_timeout(400)
    page.keyboard.press("KeyN")   # dismiss coach tip
    page.wait_for_timeout(400)
    canvas0 = page.locator("canvas").last
    b0 = canvas0.bounding_box()
    page.mouse.click(b0["x"] + b0["width"] / 2, b0["y"] + b0["height"] / 2)  # resume/click-to-play
    page.wait_for_timeout(800)

    # Fake pointer lock so the fire handler passes its gate.
    page.evaluate(
        """() => {
            const canvas = document.querySelector('canvas');
            Object.defineProperty(document, 'pointerLockElement', {
                configurable: true,
                get: () => canvas,
            });
        }"""
    )

    # Switch to the rifle for range. Loadout is [fists, pistol, rifle],
    # so Digit3 selects the rifle.
    page.keyboard.press("Digit3")
    page.wait_for_timeout(400)
    body0 = page.inner_text("body")
    rifle = "Plasma Rifle" in body0 or "Rifle" in body0
    print("RIFLE equipped:", rifle)
    # Debug: print the ARMED line
    for line in body0.splitlines():
        if "dmg" in line or "ARMED" in line or "Rifle" in line or "Pistol" in line:
            print("  WEAPON LINE:", repr(line.strip()))

    canvas = page.locator("canvas").last
    box = canvas.bounding_box()
    cx = box["x"] + box["width"] / 2
    cy = box["y"] + box["height"] / 2

    # Fire repeatedly (rifle cooldown 500ms).
    for _ in range(16):
        page.mouse.click(cx, cy)
        page.wait_for_timeout(560)

    page.wait_for_timeout(800)
    body = page.inner_text("body")
    killed = None
    for line in body.splitlines():
        s = line.strip()
        if "Drop a body" in s:
            killed = s
        if s == "KILLS":
            pass
    print("OBJECTIVE:", killed)
    print("PAGE_ERRORS:", page_errors[-8:])
    print("CONSOLE errors:", console_errs[-8:])
    browser.close()
