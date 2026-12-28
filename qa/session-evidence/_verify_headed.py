import sys
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8")
page_errors = []

with sync_playwright() as p:
    browser = p.chromium.launch(headless=False)
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    page.on("pageerror", lambda e: page_errors.append(str(e)))

    page.goto("http://localhost:5173/", wait_until="networkidle", timeout=30000)
    page.get_by_role("button", name="Enter IronHaven").last.click()
    page.wait_for_timeout(900)
    page.keyboard.press("Enter")
    page.wait_for_timeout(1200)
    page.keyboard.press("Escape")
    page.wait_for_timeout(1500)
    page.get_by_text("New runner").first.click()
    page.wait_for_timeout(2000)
    page.get_by_placeholder("YOUR NAME ON THE SHARD").fill("HEADED")
    page.get_by_text("deploy to district").click()
    page.wait_for_timeout(4500)

    canvas = page.locator("canvas").last
    box = canvas.bounding_box()
    cx = box["x"] + box["width"] / 2
    cy = box["y"] + box["height"] / 2
    page.mouse.click(cx, cy)
    page.wait_for_timeout(800)
    locked = page.evaluate("() => !!document.pointerLockElement")
    print("POINTER LOCKED:", locked)

    # Real-GPU FPS over 4 seconds
    fps = page.evaluate(
        """() => new Promise((resolve) => {
            let frames = 0;
            const start = performance.now();
            function loop() {
                frames++;
                if (performance.now() - start >= 4000) {
                    resolve(frames / ((performance.now() - start) / 1000));
                    return;
                }
                requestAnimationFrame(loop);
            }
            requestAnimationFrame(loop);
        })"""
    )
    print(f"FPS ~ {fps:.1f}")

    # If locked, fire a few times
    if locked:
        page.keyboard.down("KeyW")
        for _ in range(5):
            page.mouse.click(cx, cy)
            page.wait_for_timeout(300)
        page.keyboard.up("KeyW")
        page.wait_for_timeout(600)
        body = page.inner_text("body")
        for line in body.splitlines():
            s = line.strip()
            if "Drop a body" in s:
                print("  ->", repr(s))

    print("PAGE_ERRORS:", page_errors[-8:])
    browser.close()
