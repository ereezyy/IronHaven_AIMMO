import sys, json
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding="utf-8")
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=["--disable-gpu","--use-gl=swiftshader"])
    pg = b.new_page(viewport={"width":1280,"height":800})
    pg.goto("http://localhost:5173/", wait_until="domcontentloaded", timeout=30000)
    pg.wait_for_timeout(2500)
    pg.get_by_role("button", name="Enter the Haven").last.click()
    pg.wait_for_timeout(900); pg.keyboard.press("Enter"); pg.wait_for_timeout(1200)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(1500)
    pg.get_by_role("button", name="New runner").click(); pg.wait_for_timeout(2000)
    pg.get_by_placeholder("YOUR NAME ON THE SHARD").fill("SKILL6")
    pg.get_by_text("deploy to district").click()
    pg.wait_for_timeout(13000)   # past the 10.6s cutscene, no keys pressed
    def read():
        return pg.evaluate("""() => {
            const p = window.__ihPlayer ? window.__ihPlayer() : null;
            const c = window.__ihCam ? window.__ihCam() : null;
            return JSON.stringify({player:p, cam:c});
        }""")
    print("A after-13s:", read())
    pg.evaluate("""() => { const c = document.querySelector('canvas');
        Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => c }); }""")
    pg.keyboard.down("w"); pg.wait_for_timeout(800); pg.keyboard.up("w")
    print("B after-W:", read())
    pg.keyboard.down("d"); pg.wait_for_timeout(600); pg.keyboard.up("d")
    print("C after-D:", read())
    b.close()
