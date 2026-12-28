import sys
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding="utf-8")
logs = []
with sync_playwright() as p:
    b = p.chromium.launch(headless=True)
    pg = b.new_page(viewport={"width":1280,"height":800})
    pg.on("console", lambda m: logs.append(f"[{m.type}] {m.text}"))
    pg.on("pageerror", lambda e: logs.append(f"[PAGEERROR] {e}"))
    pg.goto("http://localhost:5173/", wait_until="domcontentloaded", timeout=30000)
    pg.wait_for_timeout(2500)
    pg.get_by_role("button", name="Enter the Haven").last.click()
    pg.wait_for_timeout(900)
    pg.keyboard.press("Enter"); pg.wait_for_timeout(1200)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(1500)
    pg.get_by_role("button", name="New runner").click()
    pg.wait_for_timeout(2000)
    pg.get_by_placeholder("YOUR NAME ON THE SHARD").fill("SKILL2")
    pg.get_by_text("deploy to district").click()
    pg.wait_for_timeout(8000)
    for _ in range(3):
        pg.keyboard.press("Escape"); pg.wait_for_timeout(350)
    pg.screenshot(path="_shot_bug1.png")
    # fake pointer lock + move + look
    pg.evaluate("""() => { const c = document.querySelector('canvas');
        Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => c }); }""")
    pg.keyboard.down("w"); pg.wait_for_timeout(600); pg.keyboard.up("w")
    pg.mouse.move(500, 400); pg.wait_for_timeout(300); pg.mouse.move(700, 350); pg.wait_for_timeout(300)
    pg.screenshot(path="_shot_bug2.png")
    print("=== console ===")
    for l in logs:
        print("  ", l[:200])
    errs = [l for l in logs if l.startswith("[error]") or l.startswith("[PAGEERROR]")]
    print(f"=== total={len(logs)} errors={len(errs)} ===")
    b.close()
