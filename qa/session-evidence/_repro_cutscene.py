import sys
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8")

console_msgs = []
page_errors = []
failed_reqs = []
navs = []

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page()
    page.on("console", lambda m: console_msgs.append(f"{m.type}: {m.text}"))
    page.on("pageerror", lambda e: page_errors.append(str(e)))
    page.on("requestfailed", lambda r: failed_reqs.append(f"{r.url} :: {r.failure}"))
    page.on("framenavigated", lambda f: navs.append(f.url))

    page.goto("http://localhost:5173/", wait_until="networkidle", timeout=30000)
    print("STEP landing url:", page.url)

    # Click "Enter IronHaven"
    page.get_by_role("button", name="Enter IronHaven").last.click()
    page.wait_for_timeout(1200)
    print("STEP after-enter url:", page.url, "| has intro text:", "ironhaven/boot" in page.inner_text("body"))

    # Skip intro: press Enter
    page.keyboard.press("Enter")
    page.wait_for_timeout(1500)
    body = page.inner_text("body")
    print("STEP after-intro-skip url:", page.url)
    print("  has cutscene dialog:", bool(page.query_selector('[role="dialog"]')))
    print("  body snippet:", repr(body[:400]))

    # Now press Escape to skip the cutscene
    page.keyboard.press("Escape")
    page.wait_for_timeout(2000)
    print("STEP after-escape url:", page.url)
    body2 = page.inner_text("body")
    print("  body snippet:", repr(body2[:400]))

    print("NAVIGATIONS:", navs)
    print("FAILED_REQS:", failed_reqs[-20:])
    print("PAGE_ERRORS:", page_errors[-20:])
    print("CONSOLE (errors/warnings):")
    for c in console_msgs:
        if c.split(':', 1)[0] in ("error", "warning", "assert"):
            print("  ", c)

    browser.close()
