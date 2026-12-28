import sys
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8")

console_logs = []
page_errors = []

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={"width": 1280, "height": 800})

    # Capture every console message + page error per the skill's console_logging pattern.
    page.on("console", lambda m: console_logs.append(f"[{m.type}] {m.text}"))
    page.on("pageerror", lambda e: page_errors.append(str(e)))

    page.goto("http://localhost:5173/", wait_until="networkidle", timeout=30000)
    page.screenshot(path="_shot_landing.png")

    page.get_by_role("button", name="Enter the Haven").last.click()
    page.wait_for_timeout(900)
    page.keyboard.press("Enter")
    page.wait_for_timeout(1200)
    page.keyboard.press("Escape")
    page.wait_for_timeout(1500)
    page.get_by_role("button", name="New runner").click()
    page.wait_for_timeout(2000)
    page.get_by_placeholder("YOUR NAME ON THE SHARD").fill("SKILL")
    page.get_by_text("deploy to district").click()
    page.wait_for_timeout(4500)
    for _ in range(3):
        page.keyboard.press("Escape")
        page.wait_for_timeout(350)
    page.keyboard.press("KeyN")
    page.wait_for_timeout(350)
    canvas = page.locator("canvas").last
    b = canvas.bounding_box()
    if b:
        page.mouse.click(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
    page.wait_for_timeout(800)

    def weapon_line():
        for line in page.inner_text("body").splitlines():
            if "dmg" in line:
                return line.strip()
        return None

    slots = []
    slots.append(("1", weapon_line()))
    for digit in ["2", "3", "4"]:
        page.keyboard.press(digit)
        page.wait_for_timeout(400)
        slots.append((digit, weapon_line()))

    # Back to the pistol and fire once to confirm ammo drains.
    page.keyboard.press("1")
    page.wait_for_timeout(300)
    page.evaluate(
        """() => { const c = document.querySelector('canvas');
            Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => c }); }"""
    )
    before = weapon_line()
    page.mouse.click(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
    page.wait_for_timeout(500)
    after = weapon_line()

    page.screenshot(path="_shot_district.png")

    print("=== weapon slots ===")
    for d, w in slots:
        print(f"  slot {d}: {w}")
    print("=== fire check ===")
    print(f"  before: {before}")
    print(f"  after:  {after}")
    print("=== console errors ===")
    errs = [l for l in console_logs if l.startswith("[error]")]
    print(f"  total console messages: {len(console_logs)}, errors: {len(errs)}")
    for e in errs[:15]:
        print("  ", e)
    print(f"  page errors: {len(page_errors)}")
    for e in page_errors[:10]:
        print("  ", e)

    browser.close()
