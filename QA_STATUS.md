# IronHaven — QA and delivery evidence

> **Historical record — not the workspace's current-state board.** Current state and next steps
> live only in the [workspace README](../README.md). This file records the QA evidence from
> 27–28 December 2026 and deliberately does not track repository HEAD or deployment state.

- Objective: IronHaven gameplay reconstruction — movement, combat feedback, camera, NPC navigation.
- Stage recorded: **P0 complete; P1 partially done; QA closeout (soak + recordings) complete on 2026-12-27.**
- Last QA evidence update: **2026-12-27 (late evening)**.
- Delivery/push history: dated [launch log](../docs/LAUNCH-PUSH-2026-12-28.md) and
  [project record](STATUS.md). Neither is a current-state source.

## QA verification record (2026-12-27)

| Check                   | Result                                                                 |
| ----------------------- | ---------------------------------------------------------------------- |
| `npm test` (vitest run) | **345 passed / 345**, 47 test files, 16.9 s                            |
| `npx tsc --noEmit`      | **clean** (exit 0)                                                     |
| `npm run build`         | **succeeds** in 6.32 s (only the >900 kB chunk warning)                |
| 30-minute soak          | **1,800.6 s · 0 page errors · 0 crashes · 0 context lost** (see below) |
| Before/after clips      | recorded; see `qa/soak-2026-12-27/README.md`                           |

## QA acceptance checklist

| #   | Item                                 | Status | Evidence                                                                                                                                                                                                                                    |
| --- | ------------------------------------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Game launches without runtime errors | ✅     | Browser: landing→district; no page errors                                                                                                                                                                                                   |
| 2   | Player spawns with visible weapons   | ✅     | HUD "Cyber Pistol" / 4-slot loadout                                                                                                                                                                                                         |
| 3   | Sprint works consistently            | ✅     | Hold Shift = run (10 m/s), release = walk; stamina drains                                                                                                                                                                                   |
| 4   | Jumping and collisions work          | ✅     | Jump buffering + coyote time; Rapier capsule vs buildings                                                                                                                                                                                   |
| 5   | Shooting follows the crosshair       | ✅     | `ballistics.ts` raycast                                                                                                                                                                                                                     |
| 6   | Walls block gunfire                  | ✅     | `clearance()` occlusion                                                                                                                                                                                                                     |
| 7   | Reloading and weapon switching work  | ✅     | `Magazines` + `1–4` slots; soak exercised 161 reloads + 80 switches                                                                                                                                                                         |
| 8   | NPCs navigate around buildings       | ✅     | `buildingBlocked` avoidance                                                                                                                                                                                                                 |
| 9   | Combat is responsive                 | ✅     | Headshot (2×, gold reticle) + hit feedback                                                                                                                                                                                                  |
| 10  | Camera movement feels immediate      | ✅     | Shoulder + collision + sprint FOV + sensitivity                                                                                                                                                                                             |
| 11  | Death and respawning work            | ✅     | Soak: 21 deaths, 21 respawns, continued to end                                                                                                                                                                                              |
| 12  | Progress survives restarting         | ✅     | Progress snapshot + build persistence                                                                                                                                                                                                       |
| 13  | Performance targets measured         | ✅     | 60.1 fps on old main / 52.6 fps on reconciled line — headed Chromium, 3 s samples; SwiftShader soak 4.86 fps is software only                                                                                                               |
| 14  | 30-min session without crashes       | ✅     | **1,800.6 s, 0 page errors, 0 crashes, 0 context lost**; 21 deaths/respawns; 1,452 shots; 6 zones. Caveat: one non-fatal React "Maximum update depth exceeded" warning early in the run; not reproduced in 95 s reruns (merged & pristine). |
| 15  | Existing systems remain functional   | ✅     | 345/345 tests, tsc clean, build OK (2026-12-27)                                                                                                                                                                                             |
| 16  | Before/after gameplay recordings     | ✅     | `qa/soak-2026-12-27/gameplay-before-old-main-2026-12-27.mp4`, `gameplay-after-2026-12-27.mp4` (old main clip recreated from b8bd0cf)                                                                                                        |

Soak details: headless Chromium `--use-gl=swiftshader`, 1280×800, Vite dev build, 22:54:49→23:25:09 CT.
Full data: `qa/soak-2026-12-27/full.json`; summary and caveats: `qa/soak-2026-12-27/README.md`.
The 2 console errors: EBAIF `ws://127.0.0.1:8765/ws` refused (expected: bridge service offline,
game falls back offline) and the one React warning above. Heap 159.3→202.2 MB (limit ~3.59 GB).

## What shipped earlier (2026-12-18 pass)

- Movement: run 6 / sprint 10 / crouch 2 m/s, jump buffering + coyote, dodge `C`, crouch camera-lower + pose.
- Combat: camera-raycast aim + wall obstruction, headshots (2×), magazines, 4-slot loadout.
- Camera: shoulder view + collision, sprint FOV kick, shoulder switch `Q`, sensitivity `[`/`]`.
- NPC: building avoidance, line-of-sight gating. Perf: `performance` tier default, low-tier rendering.
- Newest `codex/verified-playable` line adds modern camera spring/brake/ADS, punchier gunfeel,
  Quaternius NPC/prey visuals, locomotion/mouse-look modules and DEV-only `__ihQa` QA hooks.

## Remaining QA items (as recorded 2026-12-27)

- **Investigate** the intermittent React "Maximum update depth exceeded" warning (one occurrence
  in the 30-min soak; not reproduced in 95 s reruns). Not a crash, but should be fixed.
- **P1 animation:** jump / roll / slide clips still need Blender→GLB authoring (asset-blocked).
  No source clips on disk; Blender 5.3 installed. (`robot_expressive.glb` Jump clips are a
  different rig — timing reference only.)
- **P1 gameplay loop:** street objectives exist; fuller 10-minute onboarding chain pending (not authorised).
- **P2 living city:** pedestrians / vehicles / vendors / weather — content pending.
- **Parked (not authorised):** EBAIF↔IronHaven bridge release (`../integration/STATUS.md`);
  multiplayer authority / shared-world deployment (`../docs/deployment-readiness.md`).

## Historical docs note

`DEPLOYMENT_STATUS.md` (old manus URL) and `SHIP.md` describe earlier deployment states; the
dated deployment record is in [STATUS.md](STATUS.md), and current state is in the
[workspace README](../README.md). The external Codex audit + plan from Dec 18 are copied at
`../docs/external/ironhaven-codex-audit-2026-12-18/`.
