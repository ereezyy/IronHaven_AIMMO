import json
import sys
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8")

BUILD = {
    "callsign": "BENCH",
    "archetype": "runner",
    "appearance": {
        "tint": "#d4d5d8", "accent": "#c03a30", "accent2": "#2b2f36",
        "skinTone": "#e0b48c", "gear": "none", "bodyScale": 1,
    },
    "bonuses": {"combat": 0, "stealth": 0, "driving": 0, "intimidation": 0},
    "parts": {"weapon": "weapon_blaster_h"},
}

FPS_JS = """() => new Promise((resolve) => {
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

with sync_playwright() as p:
    browser = p.chromium.launch(headless=False)
    for tier in ["cinematic", "balanced", "performance", "safe"]:
        ctx = browser.new_context(viewport={"width": 1280, "height": 800})
        page = ctx.new_page()
        page.add_init_script(f"""
            localStorage.setItem('ironhaven-seen-opening', '1');
            localStorage.setItem('ironhaven-seen-district-drop', '1');
            localStorage.setItem('ironhaven-seen-controls', '1');
            localStorage.setItem('ironhaven-character', {json.dumps(BUILD)});
            localStorage.setItem('ironhaven_gfx_tier', '{tier}');
        """)
        page.goto("http://localhost:5173/", wait_until="networkidle", timeout=30000)
        page.get_by_role("button", name="Enter IronHaven").last.click()
        page.wait_for_timeout(1000)
        page.get_by_text("Enter District 01").first.click()
        page.wait_for_timeout(4500)
        fps = page.evaluate(FPS_JS)
        print(f"{tier:11s}: {fps:5.1f} FPS")
        ctx.close()
    browser.close()
