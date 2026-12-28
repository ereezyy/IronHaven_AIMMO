from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    page.goto("http://localhost:5173")
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(4000)
    page.screenshot(path="_recon_landing.png", full_page=True)
    print("URL:", page.url)
    print("TITLE:", repr(page.title()))
    print("=== BUTTONS ===")
    for i, b in enumerate(page.locator("button").all()):
        try:
            print(i, repr(b.inner_text().strip()[:80]))
        except Exception as e:
            print(i, "err", str(e)[:60])
    print("=== LINKS ===")
    for i, a in enumerate(page.locator("a").all()):
        try:
            print(i, repr(a.inner_text().strip()[:80]))
        except Exception:
            pass
    print("=== INPUTS ===")
    for i, el in enumerate(page.locator("input").all()):
        print(i, el.get_attribute("type"), repr(el.get_attribute("placeholder")))
    print("=== BODY TEXT ===")
    print(page.locator("body").inner_text()[:900])
    browser.close()
