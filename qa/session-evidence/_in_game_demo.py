from playwright.sync_api import sync_playwright

build = {
    "callsign": "RUNNER",
    "archetype": "runner",
    "appearance": {"tint": "#d4d5d8", "accent": "#c03a30", "accent2": "#2b2f36", "skinTone": "#e0b48c", "gear": "none", "bodyScale": 1},
    "bonuses": {"combat": 0, "stealth": 0, "driving": 0, "intimidation": 0},
    "parts": {},
}

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, args=["--use-gl=swiftshader"])
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    console = []
    page.on("console", lambda msg: console.append(f"{msg.type}: {msg.text}"))
    page.on("pageerror", lambda err: console.append(f"PAGEERROR: {err}"))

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
    page.wait_for_timeout(4000)
    page.locator("button", has_text="Enter District 01").first.click()

    # Wait for the game HUD (stable element) rather than a fixed timeout.
    try:
        page.wait_for_selector("text=HEALTH", timeout=120000)
        hud_ready = True
    except Exception as e:
        hud_ready = f"NO_HUD: {str(e)[:80]}"
    canvas_count = page.locator("canvas").count()
    page.wait_for_timeout(20000)

    joined = "\n".join(console)
    connected = "[ebaif] connected" in joined
    policy_update = "policy_update" in joined

    with open("_demo_result.txt", "w", encoding="utf-8") as f:
        f.write(f"canvas_count={canvas_count}\n")
        f.write(f"hud_ready={hud_ready}\n")
        f.write(f"url={page.url}\n")
        f.write(f"BRIDGE_CONNECTED={connected}\n")
        f.write(f"POLICY_UPDATE_SEEN={policy_update}\n")
        f.write("=== BODY (first 400) ===\n")
        try:
            f.write(page.locator("body").inner_text()[:400] + "\n")
        except Exception as e:
            f.write(f"body err: {e}\n")
        f.write("=== CONSOLE ===\n")
        for line in console:
            f.write(line + "\n")
    print("canvas_count:", canvas_count)
    print("BRIDGE_CONNECTED:", connected)
    print("POLICY_UPDATE_SEEN:", policy_update)
    browser.close()
