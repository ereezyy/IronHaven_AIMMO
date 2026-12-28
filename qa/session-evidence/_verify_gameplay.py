import sys
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8")
page_errors = []
console_errs = []

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page()
    page.on("pageerror", lambda e: page_errors.append(str(e)))
    page.on("console", lambda m: console_errs.append(f"{m.type}: {m.text}") if m.type == "error" else None)

    page.goto("http://localhost:5173/", wait_until="networkidle", timeout=30000)
    page.get_by_role("button", name="Enter IronHaven").last.click()
    page.wait_for_timeout(900)
    page.keyboard.press("Enter")   # skip intro
    page.wait_for_timeout(1200)
    page.keyboard.press("Escape")  # skip cinematic
    page.wait_for_timeout(1500)
    page.get_by_text("New runner").first.click()
    page.wait_for_timeout(2000)

    # Fill callsign and deploy to district
    page.get_by_placeholder("YOUR NAME ON THE SHARD").fill("TESTRUNNER")
    page.wait_for_timeout(300)
    page.get_by_text("deploy to district").click()
    page.wait_for_timeout(4000)

    body = page.inner_text("body")
    print("IN DISTRICT (url:", page.url, ")")
    print("HUD snippet:", repr(body[:600]))

    # FPS over 3 seconds
    fps = page.evaluate(
        """() => new Promise((resolve) => {
            let frames = 0;
            const start = performance.now();
            function loop() {
                frames++;
                if (performance.now() - start >= 3000) {
                    resolve(frames / ((performance.now() - start) / 1000));
                    return;
                }
                requestAnimationFrame(loop);
            }
            requestAnimationFrame(loop);
        })"""
    )
    print(f"FPS ~ {fps:.1f}")

    # Simulate movement + sprint + fire + reload + switch
    page.keyboard.down("KeyW")
    page.keyboard.down("ShiftLeft")
    page.wait_for_timeout(800)
    page.keyboard.up("ShiftLeft")
    page.keyboard.up("KeyW")
    page.mouse.click(400, 300)  # fire (needs pointer lock)
    page.wait_for_timeout(300)
    page.keyboard.press("KeyR")  # reload
    page.keyboard.press("Digit2")  # switch to rifle
    page.wait_for_timeout(1200)

    print("PAGE_ERRORS:", page_errors[-10:])
    print("CONSOLE errors:", console_errs[-10:])
    browser.close()
