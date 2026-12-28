"""IronHaven 30-minute stability soak (Playwright, headless Chromium/SwiftShader).

Usage (with the Vite dev server already on http://127.0.0.1:5173):
    python qa/soak-2026-12-27/soak.py 1800 full
    python qa/soak-2026-12-27/soak.py 60 smoke

Writes <tag>.json (summary + minute samples) and prints a minute heartbeat.
The DEV-only window.__ihQa hook is used for reliable aim/warp/fire; ordinary
keyboard input also drives movement, sprint, jump, reload and weapon switches.
"""
import json
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8")

HERE = Path(__file__).resolve().parent
SECONDS = int(sys.argv[1]) if len(sys.argv) > 1 else 1800
TAG = sys.argv[2] if len(sys.argv) > 2 else "full"
OUT = HERE / f"{TAG}.json"
URL = "http://127.0.0.1:5173/"

BUILD = {
    "callsign": "RUNNER",
    "archetype": "runner",
    "appearance": {
        "tint": "#d4d5d8",
        "accent": "#c03a30",
        "accent2": "#2b2f36",
        "skinTone": "#e0b48c",
        "gear": "none",
        "bodyScale": 1,
    },
    "bonuses": {"combat": 0, "stealth": 0, "driving": 0, "intimidation": 0},
    "parts": {},
}

STATE = {
    "tag": TAG,
    "started_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
    "planned_seconds": SECONDS,
    "url": URL,
    "browser": "chromium headless --use-gl=swiftshader 1280x800",
    "samples": [],
    "page_errors": [],
    "console_errors": [],
    "console_warnings": [],
    "crashes": [],
    "context_lost": 0,
    "cycles": 0,
    "deaths": 0,
    "respawns": 0,
    "warp_success": 0,
    "warp_fail": 0,
    "fires": 0,
    "key_moves": 0,
    "weapon_switches": 0,
    "reloads": 0,
    "snapshot_start": None,
    "snapshot_end": None,
    "zones_seen": [],
}


def save():
    OUT.write_text(json.dumps(STATE, indent=1), encoding="utf-8")


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, args=["--use-gl=swiftshader"])
        page = browser.new_page(viewport={"width": 1280, "height": 800})
        page.on("pageerror", lambda e: STATE["page_errors"].append(str(e)[:500]))
        page.on(
            "console",
            lambda m: (
                STATE["console_errors"].append(m.text[:400])
                if m.type == "error"
                else STATE["console_warnings"].append(m.text[:400])
                if m.type == "warning"
                else None
            ),
        )
        page.on("crash", lambda _: STATE["crashes"].append(time.strftime("%H:%M:%S")))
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
        page.wait_for_timeout(1500)
        page.get_by_role("button", name="Enter the Haven").first.click(timeout=15000)
        page.wait_for_timeout(2500)
        page.get_by_role("button", name="Enter District 01").first.click(timeout=15000)
        page.wait_for_function("() => !!window.__ihQa", timeout=180000)
        page.wait_for_timeout(2000)

        # Best-effort: click the world once (arms look/sound + mouse lock) and skip the coach tour.
        try:
            page.locator("canvas").last.click(position={"x": 640, "y": 400}, timeout=5000)
        except Exception:
            pass
        for label in ("SKIP TOUR",):
            try:
                b = page.get_by_role("button", name=label).first
                if b.count():
                    b.click(timeout=2000)
            except Exception:
                pass
        page.wait_for_timeout(800)

        # rAF frame counter / longest gap.
        page.evaluate(
            """() => {
                window.__soak = { frames: 0, start: performance.now(), last: performance.now(), longestGap: 0 };
                function tick(t) {
                    const s = window.__soak;
                    if (t - s.last > s.longestGap) s.longestGap = t - s.last;
                    s.last = t; s.frames++;
                    requestAnimationFrame(tick);
                }
                requestAnimationFrame(tick);
            }"""
        )

        def snap():
            return page.evaluate("() => window.__ihQa ? window.__ihQa.snapshot() : null")

        start_snap = snap()
        STATE["snapshot_start"] = start_snap
        zones = set()
        if start_snap:
            zones.add(start_snap["zone"]["label"])
        STATE["zones_seen"] = sorted(zones)

        t0 = time.monotonic()
        next_report = t0 + 60
        last_report_m = 0
        prev_frames = None
        prev_t = None
        crashed = False

        while time.monotonic() - t0 < SECONDS:
            try:
                s = snap()
                if s is None:
                    STATE["crashes"].append("snapshot None @ " + time.strftime("%H:%M:%S"))
                    break
                if s["health"] <= 0:
                    STATE["deaths"] += 1
                    STATE["respawns"] += 1
                    try:
                        page.evaluate("() => window.__ihQa.respawn()")
                    except Exception:
                        pass
                    page.wait_for_timeout(500)
                    continue
                if s["zone"]["label"] not in zones:
                    zones.add(s["zone"]["label"])
                    STATE["zones_seen"] = sorted(zones)

                phase = STATE["cycles"] % 12
                if phase in (0, 4, 8):
                    # Ordinary keyboard locomotion: sprint forward and jump.
                    page.keyboard.down("KeyW")
                    page.keyboard.down("ShiftLeft")
                    page.wait_for_timeout(400)
                    page.keyboard.press("Space")
                    page.wait_for_timeout(1600)
                    page.keyboard.up("ShiftLeft")
                    page.keyboard.up("KeyW")
                    STATE["key_moves"] += 1
                elif phase in (1, 2, 5, 6, 9, 10):
                    ok = page.evaluate(
                        "() => window.__ihQa.warpNear({outsideSafe:true, standoff:4.5, maxDist:120})"
                    )
                    if ok:
                        STATE["warp_success"] += 1
                        page.wait_for_timeout(350)
                        for _ in range(3):
                            page.evaluate("() => window.__ihQa.fire()")
                            STATE["fires"] += 1
                            page.wait_for_timeout(120)
                    else:
                        STATE["warp_fail"] += 1
                        # fall back to aim/fire where we are
                        page.evaluate("() => window.__ihQa.aimNearest({ maxDist: 120 })")
                        page.evaluate("() => window.__ihQa.fire()")
                        STATE["fires"] += 1
                        page.wait_for_timeout(400)
                elif phase in (3, 7):
                    page.keyboard.press("KeyR")
                    STATE["reloads"] += 1
                    page.wait_for_timeout(400)
                elif phase in (11,):
                    for k in ("Digit2", "Digit1"):
                        page.keyboard.press(k)
                    STATE["weapon_switches"] += 1
                    page.wait_for_timeout(300)
                else:
                    page.wait_for_timeout(500)
                STATE["cycles"] += 1
            except Exception as e:
                STATE["crashes"].append("loop error: " + str(e)[:300])
                crashed = True
                break

            now = time.monotonic()
            if now >= next_report:
                elapsed = now - t0
                m = int(round(elapsed / 60))
                try:
                    perf = page.evaluate(
                        """() => {
                            const s = window.__soak || {};
                            const now = performance.now();
                            return {
                                frames: s.frames, elapsed_ms: now - s.start,
                                longestGapMs: s.longestGap,
                                heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 104857.6) / 10 : null,
                                heapLimitMB: performance.memory ? Math.round(performance.memory.jsHeapSizeLimit / 1048576) : null,
                            };
                        }"""
                    )
                    fps = None
                    if perf.get("frames") and perf.get("elapsed_ms"):
                        fps = round(perf["frames"] / (perf["elapsed_ms"] / 1000.0), 2)
                    sn = snap()
                except Exception as e:
                    STATE["crashes"].append("report error: " + str(e)[:300])
                    crashed = True
                    break
                sample = {
                    "minute": m,
                    "t_s": round(elapsed, 1),
                    "fps_avg": fps,
                    "raf_longest_gap_ms": round(perf.get("longestGapMs") or 0, 1),
                    "heapMB": perf.get("heapMB"),
                    "heapLimitMB": perf.get("heapLimitMB"),
                    "health": sn["health"] if sn else None,
                    "kills": sn["kills"] if sn else None,
                    "huntKills": sn["huntKills"] if sn else None,
                    "money": sn["money"] if sn else None,
                    "zone": sn["zone"]["label"] if sn else None,
                    "player": sn["player"] if sn else None,
                    "aliveNpcs": sum(1 for n in sn["npcs"] if n["mood"] != "dead" and n["health"] > 0) if sn else None,
                    "alivePrey": sum(1 for n in sn["prey"] if n["mood"] != "dead" and n["health"] > 0) if sn else None,
                    "cycles": STATE["cycles"],
                    "fires": STATE["fires"],
                    "deaths": STATE["deaths"],
                    "console_errors": len(STATE["console_errors"]),
                    "page_errors": len(STATE["page_errors"]),
                    "context_lost_msgs": sum(1 for w in STATE["console_warnings"] if "Context Lost" in w),
                }
                STATE["samples"].append(sample)
                STATE["snapshot_end"] = sn
                save()
                print(
                    f"[{m:02d}m] fps={fps} heap={sample['heapMB']}MB hp={sample['health']} kills={sample['kills']} "
                    f"money={sample['money']} zone={sample['zone']} cycles={STATE['cycles']} errs={len(STATE['console_errors'])} "
                    f"pageerrs={len(STATE['page_errors'])} ctxLost={sample['context_lost_msgs']}",
                    flush=True,
                )
                next_report = now + 60

        elapsed = time.monotonic() - t0
        STATE["elapsed_s"] = round(elapsed, 1)
        try:
            STATE["snapshot_end"] = snap() or STATE["snapshot_end"]
        except Exception:
            pass
        try:
            page.screenshot(path=str(HERE / f"{TAG}-final.png"))
        except Exception:
            pass
        STATE["finished_at"] = time.strftime("%Y-%m-%dT%H:%M:%S%z")
        STATE["crashed"] = crashed or bool(STATE["crashes"])
        STATE["console_error_categories"] = {}
        for e in STATE["console_errors"]:
            key = e[:90]
            STATE["console_error_categories"][key] = STATE["console_error_categories"].get(key, 0) + 1
        save()
        print(
            f"DONE elapsed={elapsed:.0f}s cycles={STATE['cycles']} fires={STATE['fires']} "
            f"kills={STATE['snapshot_end']['kills'] if STATE['snapshot_end'] else None} "
            f"pageErrors={len(STATE['page_errors'])} crashes={len(STATE['crashes'])} "
            f"consoleErrors={len(STATE['console_errors'])}",
            flush=True,
        )
        try:
            browser.close()
        except Exception:
            pass


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        STATE["fatal"] = str(exc)[:1000]
        save()
        raise
