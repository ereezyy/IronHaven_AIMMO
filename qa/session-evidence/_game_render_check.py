from playwright.sync_api import sync_playwright

console_msgs = []
page_errors = []

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page()
    page.on("console", lambda m: console_msgs.append(f"{m.type}: {m.text}"))
    page.on("pageerror", lambda e: page_errors.append(str(e)))

    page.goto("http://localhost:5173/", wait_until="domcontentloaded", timeout=30000)
    page.wait_for_load_state("networkidle", timeout=30000)
    page.wait_for_timeout(2000)

    title = page.title()
    body_text = page.inner_text("body")[:800]
    page.screenshot(path="_game_render.png", full_page=False)

    print("TITLE:", title)
    print("BODY_TEXT:", repr(body_text))
    print("CONSOLE:")
    for c in console_msgs[-40:]:
        print("  ", c)
    print("PAGE_ERRORS:")
    for e in page_errors[-20:]:
        print("  ", e)

    browser.close()
