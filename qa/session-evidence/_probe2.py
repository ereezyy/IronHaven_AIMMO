import sys
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding="utf-8")
logs, errs, pageerrs = [], [], []
with sync_playwright() as p:
    b = p.chromium.launch(headless=True)
    pg = b.new_page(viewport={"width":1280,"height":800})
    pg.on("console", lambda m: logs.append(f"[{m.type}] {m.text}"))
    pg.on("pageerror", lambda e: pageerrs.append(str(e)))
    pg.goto("http://localhost:5173/", wait_until="networkidle", timeout=30000)
    pg.get_by_role("button", name="Enter the Haven").last.click()
    pg.wait_for_timeout(900)
    pg.keyboard.press("Enter"); pg.wait_for_timeout(1200)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(1500)
    pg.get_by_role("button", name="New runner").click()
    pg.wait_for_timeout(2000)
    pg.get_by_placeholder("YOUR NAME ON THE SHARD").fill("SKILL")
    pg.get_by_text("deploy to district").click()
    pg.wait_for_timeout(9000)
    for _ in range(3):
        pg.keyboard.press("Escape"); pg.wait_for_timeout(350)
    cs = pg.locator("canvas")
    print("canvas count:", cs.count())
    for i in range(cs.count()):
        bb = cs.nth(i).bounding_box()
        print(f"  canvas {i}: bb={bb}")
    pg.screenshot(path="_shot_district2.png")
    print("=== console errors ===")
    err = [l for l in logs if l.startswith("[error]")]
    print(f"messages={len(logs)} errors={len(err)} pageerrs={len(pageerrs)}")
    for e in err[:12]: print("  ", e[:200])
    for e in pageerrs[:8]: print("  PAGE:", e[:200])
    b.close()
