import sys, json, time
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
    pg.get_by_placeholder("YOUR NAME ON THE SHARD").fill("SKILL8")
    pg.get_by_text("deploy to district").click(); pg.wait_for_timeout(14000)
    for _ in range(5):
        pg.keyboard.down("w"); pg.wait_for_timeout(200); pg.keyboard.up("w"); pg.wait_for_timeout(200)
    def rd(name):
        try:
            v = pg.evaluate(f"window.__ih{name} ? JSON.stringify(window.__ih{name}()) : 'null'")
        except Exception as e:
            v = "ERR " + str(e)
        return v
    print("blocked:", rd("Blocked"))
    print("player:", rd("Player"))
    b.close()
