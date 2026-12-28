import sys
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8")
page_errors = []
console_errs = []

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page()
    page.on("pageerror", lambda e: page_errors.append(str(e)))
    page.on("console", lambda m: console_errs.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)

    page.goto("http://localhost:5173/", wait_until="networkidle", timeout=30000)
    page.get_by_role("button", name="Enter IronHaven").last.click()
    page.wait_for_timeout(900)
    page.keyboard.press("Enter")  # skip intro
    page.wait_for_timeout(1200)
    page.keyboard.press("Escape")  # skip cinematic
    page.wait_for_timeout(1500)
    print("MENU url:", page.url)
    body = page.inner_text("body")
    print("MENU has 'New runner':", "New runner" in body)

    # Enter the character creator
    try:
        page.get_by_text("New runner").first.click()
        page.wait_for_timeout(2500)
        body2 = page.inner_text("body")
        print("CREATOR has 'archetype':", "archetype" in body2.lower())
        print("CREATOR has 'callsign':", "callsign" in body2.lower() or "name" in body2.lower())
        print("CREATOR snippet:", repr(body2[:300]))
    except Exception as e:
        print("CREATOR step error:", str(e)[:200])

    print("PAGE_ERRORS:", page_errors[-10:])
    print("CONSOLE (err/warn):", console_errs[-12:])
    browser.close()
