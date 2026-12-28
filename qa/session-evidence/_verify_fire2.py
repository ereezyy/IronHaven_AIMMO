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
    page.get_by_placeholder("YOUR NAME ON THE SHARD").fill("FIRE2")
    page.get_by_text("deploy to district").click(); page.wait_for_timeout(4500)
    for _ in range(3):
        page.keyboard.press("Escape"); page.wait_for_timeout(400)
    page.keyboard.press("KeyN"); page.wait_for_timeout(400)
    canvas = page.locator("canvas").last
    b = canvas.bounding_box()
    page.mouse.click(b["x"] + b["width"]/2, b["y"] + b["height"]/2); page.wait_for_timeout(800)
    page.evaluate("""() => { const c = document.querySelector('canvas');
        Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => c }); }""")

    def weapon():
        for line in page.inner_text("body").splitlines():
            if "dmg" in line:
                return line.strip()
        return None

    print("start weapon:", weapon())
    page.keyboard.press("Digit2"); page.wait_for_timeout(400)
    print("after 2:", weapon())
    page.keyboard.press("Digit1"); page.wait_for_timeout(400)
    print("after 1:", weapon())

    # aim: move mouse to center then fire rifle (slot 2)
    page.keyboard.press("Digit2"); page.wait_for_timeout(300)
    box = canvas.bounding_box()
    cx, cy = box["x"] + box["width"]/2, box["y"] + box["height"]/2
    for _ in range(14):
        page.mouse.click(cx, cy); page.wait_for_timeout(560)
    page.wait_for_timeout(800)
    body = page.inner_text("body")
    for line in body.splitlines():
        if "Drop a body" in line or "kill" in line.lower():
            print("OBJ:", line.strip())
    print("errors:", errs[-6:])
    browser.close()
