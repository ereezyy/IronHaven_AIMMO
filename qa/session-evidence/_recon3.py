from playwright.sync_api import sync_playwright

build = {
    "callsign": "RUNNER",
    "archetype": "runner",
    "appearance": {"tint": "#d4d5d8", "accent": "#c03a30", "accent2": "#2b2f36", "skinTone": "#e0b48c", "gear": "none", "bodyScale": 1},
    "bonuses": {"combat": 0, "stealth": 0, "driving": 0, "intimidation": 0},
    "parts": {},
}

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    page.goto("http://localhost:5173")
    page.wait_for_load_state("networkidle")
    page.evaluate(
        """
        (build) => {
            localStorage.setItem('ironhaven-character', JSON.stringify(build));
            localStorage.setItem('ironhaven-username', build.callsign);
            localStorage.setItem('ironhaven-seen-opening', '1');
            localStorage.setItem('ironhaven-seen-district-drop', '1');
            localStorage.setItem('ironhaven-seen-controls', '1');
        }
        """,
        build,
    )
    page.reload()
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(3000)
    page.locator("button", has_text="ENTER THE HAVEN").first.click()
    page.wait_for_timeout(5000)

    with open("_menu.html", "w", encoding="utf-8") as f:
        f.write(page.content())

    with open("_menu_buttons.txt", "w", encoding="utf-8") as f:
        f.write("=== BUTTONS ===\n")
        for i, b in enumerate(page.locator("button").all()):
            try:
                txt = b.inner_text().strip()
                html = b.evaluate("el => el.outerHTML.slice(0, 400)")
                f.write(f"[{i}] text={txt!r}\n    html={html}\n")
            except Exception as e:
                f.write(f"[{i}] err={e}\n")
        f.write("\n=== clickable divs (onClick via text) ===\n")
        for i, el in enumerate(page.locator("[role='button'], button, a").all()):
            try:
                f.write(f"[{i}] tag={el.evaluate('el => el.tagName')} text={el.inner_text().strip()!r}\n")
            except Exception:
                pass

    print("DONE")
    browser.close()
