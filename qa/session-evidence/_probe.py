import sys
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding="utf-8")
with sync_playwright() as p:
    b = p.chromium.launch(headless=True)
    pg = b.new_page(viewport={"width":1280,"height":800})
    pg.goto("http://localhost:5173/", wait_until="networkidle", timeout=30000)
    pg.get_by_role("button", name="Enter the Haven").last.click()
    pg.wait_for_timeout(900)
    pg.keyboard.press("Enter")
    pg.wait_for_timeout(1200)
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(2000)
    pg.screenshot(path="_shot_after_enter.png")
    print("=== BODY ===")
    print(pg.inner_text("body")[:1200])
    print("=== BUTTONS ===")
    for btn in pg.get_by_role("button").all():
        try: print("  btn:", repr(btn.inner_text()[:40]))
        except: pass
    b.close()
