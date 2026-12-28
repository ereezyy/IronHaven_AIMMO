"""Record a short IronHaven gameplay clip after the branch reconciliation.

Runs Playwright Chromium (headed by default so the real GPU renders the game),
records 1280x720 WebM, reports measured rAF FPS, then converts to H.264 MP4.

Usage (with the Vite dev server on http://127.0.0.1:5173):
    python qa/soak-2026-12-27/record_gameplay.py [seconds]
"""
import json
import shutil
import subprocess
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8")

HERE = Path(__file__).resolve().parent
RAW = HERE / "video-raw"
SECONDS = int(sys.argv[1]) if len(sys.argv) > 1 else 70
HEADLESS = sys.argv[2].lower() == "headless" if len(sys.argv) > 2 else False
URL = "http://127.0.0.1:5173/"

BUILD = {
    "callsign": "RUNNER",
    "archetype": "runner",
    "appearance": {"tint": "#d4d5d8", "accent": "#c03a30", "accent2": "#2b2f36", "skinTone": "#e0b48c", "gear": "none", "bodyScale": 1},
    "bonuses": {"combat": 0, "stealth": 0, "driving": 0, "intimidation": 0},
    "parts": {},
}

result = {"seconds": SECONDS, "headless": HEADLESS, "console_errors": [], "page_errors": [], "frames": 0, "fired": 0}


def main():
    RAW.mkdir(exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=HEADLESS)
        ctx = browser.new_context(
            viewport={"width": 1280, "height": 720},
            record_video_dir=str(RAW),
            record_video_size={"width": 1280, "height": 720},
        )
        page = ctx.new_page()
        page.on("pageerror", lambda e: result["page_errors"].append(str(e)[:500]))
        page.on("console", lambda m: result["console_errors"].append(m.text[:300]) if m.type == "error" else None)

        page.goto(URL, wait_until="load", timeout=60000)
        page.wait_for_timeout(1200)
        page.evaluate(
            """(build) => {
                localStorage.setItem('ironhaven-character', JSON.stringify(build));
                localStorage.setItem('ironhaven-username', build.callsign);
                localStorage.setItem('ironhaven-seen-opening', '1');
                localStorage.setItem('ironhaven-seen-district-drop', '1');
                localStorage.setItem('ironhaven-seen-controls', '1');
            }""",
            BUILD,
        )
        page.reload(wait_until="load", timeout=60000)
        page.wait_for_timeout(2000)
        page.screenshot(path=str(HERE / "clip-01-landing.png"))
        page.get_by_role("button", name="Enter the Haven").first.click(timeout=15000)
        page.wait_for_timeout(2500)
        page.screenshot(path=str(HERE / "clip-02-menu.png"))
        page.get_by_role("button", name="Enter District 01").first.click(timeout=15000)
        page.wait_for_function("() => !!window.__ihQa", timeout=180000)
        page.wait_for_timeout(2500)
        try:
            page.locator("canvas").last.click(position={"x": 640, "y": 360}, timeout=5000)
        except Exception:
            pass
        for label in ("SKIP TOUR",):
            try:
                b = page.get_by_role("button", name=label).first
                if b.count():
                    b.click(timeout=2000)
            except Exception:
                pass
        page.wait_for_timeout(1200)
        page.screenshot(path=str(HERE / "clip-03-start.png"))

        def snap():
            return page.evaluate("() => window.__ihQa ? window.__ihQa.snapshot() : null")

        start = snap()
        result["snapshot_start"] = {"zone": start["zone"], "health": start["health"], "money": start["money"], "kills": start["kills"]}

        # Measure real rAF rate for ~3 seconds.
        fps = page.evaluate(
            """() => new Promise((resolve) => {
                let n = 0; const t0 = performance.now();
                function loop() { n++; const t = performance.now(); if (t - t0 >= 3000) resolve(n / ((t - t0) / 1000)); else requestAnimationFrame(loop); }
                requestAnimationFrame(loop);
            })"""
        )
        result["raf_fps_3s"] = round(fps, 1)

        t0 = time.monotonic()
        cycle = 0
        while time.monotonic() - t0 < SECONDS:
            try:
                s = snap()
                if s is None:
                    break
                if s["health"] <= 0:
                    page.evaluate("() => window.__ihQa.respawn()")
                    page.wait_for_timeout(500)
                    continue
                phase = cycle % 9
                if phase in (0, 3, 6):
                    page.keyboard.down("KeyW")
                    page.keyboard.down("ShiftLeft")
                    page.wait_for_timeout(500)
                    page.keyboard.press("Space")
                    page.wait_for_timeout(1800)
                    page.keyboard.up("ShiftLeft")
                    page.keyboard.up("KeyW")
                    page.wait_for_timeout(300)
                elif phase in (1, 4, 7):
                    ok = page.evaluate("() => window.__ihQa.warpNear({outsideSafe:true, standoff:4.5, maxDist:120})")
                    if ok:
                        page.wait_for_timeout(350)
                        before = snap()["kills"]
                        for _ in range(9):
                            page.evaluate("() => window.__ihQa.fire()")
                            result["fired"] += 1
                            page.wait_for_timeout(170)
                            if snap()["kills"] > before:
                                break
                            if snap()["health"] <= 0:
                                break
                elif phase == 2:
                    page.keyboard.press("KeyR")
                    page.wait_for_timeout(500)
                else:
                    page.wait_for_timeout(450)
                cycle += 1
            except Exception as e:
                result["loop_error"] = str(e)[:400]
                break
        end = snap()
        result["snapshot_end"] = {"zone": end["zone"], "health": end["health"], "money": end["money"], "kills": end["kills"], "player": end["player"]}
        result["elapsed_s"] = round(time.monotonic() - t0, 1)
        result["cycles"] = cycle
        page.screenshot(path=str(HERE / "clip-04-end.png"))
        video = page.video
        try:
            ctx.close()
            browser.close()
        except Exception:
            pass
        webm = HERE / "gameplay-after-2026-12-27.webm"
        if video.path():
            shutil.copyfile(video.path(), webm)
        result["webm"] = str(webm.name)
        result["webm_bytes"] = webm.stat().st_size if webm.exists() else 0
        mp4 = HERE / "gameplay-after-2026-12-27.mp4"
        try:
            subprocess.run(
                ["ffmpeg", "-y", "-i", str(webm), "-c:v", "libx264", "-preset", "medium", "-crf", "23", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", str(mp4)],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                timeout=300,
            )
            result["mp4"] = str(mp4.name)
            result["mp4_bytes"] = mp4.stat().st_size
        except Exception as e:
            result["ffmpeg_error"] = str(e)[:300]
        (HERE / "gameplay-recording.json").write_text(json.dumps(result, indent=1), encoding="utf-8")
        print(json.dumps({k: result.get(k) for k in ("elapsed_s", "cycles", "fired", "raf_fps_3s", "snapshot_end", "webm_bytes", "mp4_bytes", "page_errors", "loop_error")}, indent=1), flush=True)
        print("console_errors:", len(result["console_errors"]), flush=True)


if __name__ == "__main__":
    main()
