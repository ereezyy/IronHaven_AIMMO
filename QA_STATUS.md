# IronHaven — QA and delivery status

- Objective: IronHaven gameplay reconstruction — movement, combat feedback, camera, NPC navigation.
- Current stage: **P0 complete; P1 partially done; QA closeout pending.**
- Last update: **2026-12-27** (cleaned up from the old workspace-root `MISSION_STATUS.md`).
- Git: **`wip/ebaif-bridge-wiring-2026-12-27`** — based on `main` @ `b8bd0cf`; uncommitted
  EBAIF bridge wiring from the Dec 18 work was preserved in a WIP commit on this branch.
  `main` is untouched. Older, complete bridge copy: branch `feat/ebaif-bridge` @ `b05fa43`.
  No push was done.

## Re-verified 2026-12-27

| Check | Result |
| --- | --- |
| `npm test` (vitest run) | **300 passed / 300**, 39 test files, 30.6 s |
| `npx tsc --noEmit` | **clean** (exit 0) |
| `npm run build` | **succeeds** in 13.8 s; warns that some chunks are > 900 kB (three.js 3.39 MB) |
| QA evidence | 41 session scripts/screens moved from the workspace root to `qa/session-evidence/` |

## QA acceptance checklist (original 2026-12-18 pass)

| # | Item | Status | Evidence |
|---|---|---|---|
| 1 | Game launches without runtime errors | ✅ | Browser: landing→district, zero page errors |
| 2 | Player spawns with visible weapons | ✅ | HUD "Cyber Pistol" / 4-slot loadout |
| 3 | Sprint works consistently | ✅ | Hold Shift = run (10 m/s), release = walk; stamina drains |
| 4 | Jumping and collisions work | ✅ | Jump buffering + coyote time; Rapier capsule vs buildings |
| 5 | Shooting follows the crosshair | ✅ | `ballistics.ts` raycast |
| 6 | Walls block gunfire | ✅ | `clearance()` occlusion |
| 7 | Reloading and weapon switching work | ✅ | `Magazines` + `1–4` slots |
| 8 | NPCs navigate around buildings | ✅ | `buildingBlocked` avoidance |
| 9 | Combat is responsive | ✅ | Headshot (2×, gold reticle) + hit feedback |
| 10 | Camera movement feels immediate | ✅ | Shoulder + collision + sprint FOV + sensitivity |
| 11 | Death and respawning work | ✅ | Procedural death collapse + respawn remount (code-verified) |
| 12 | Progress survives restarting | ✅ | Progress snapshot + build persistence |
| 13 | Performance targets measured | ✅ | 60 FPS reported (all tiers, headed Chromium) — not re-measured 12-27 |
| 14 | 30-min session without crashes | ⏳ | **Not yet run end-to-end** |
| 15 | Existing systems remain functional | ✅ | Re-verified 2026-12-27: 300/300 tests, tsc clean |
| 16 | Before/after gameplay recordings | ⏳ | Benchmark numbers recorded; **no video yet** |

## What shipped (previous 2026-12-18 pass)

- Movement: run 6 / sprint 10 / crouch 2 m/s, jump buffering + coyote, dodge `C`, crouch camera-lower + pose.
- Combat: camera-raycast aim + wall obstruction, headshots (2×), magazines, 4-slot loadout.
- Camera: shoulder view + collision, sprint FOV kick, shoulder switch `Q`, sensitivity `[`/`]`.
- NPC: building avoidance, line-of-sight gating.
- Perf: `performance` tier default, low-tier rendering.

## Remaining and blockers

- **QA:** 30-minute stability session and before/after gameplay video — owner: user/next session.
- **P1 animation:** procedural crouch is done; jump / roll / slide **clips** still need
  Blender→GLB exports (asset-blocked). Audit 2026-12-27: `public/models/soldier.glb` only has
  Idle, Run, Walk, TPose. `robot_expressive.glb` has separate Jump-family clips usable only as
  timing reference; Blender 5.3 is installed. No other .blend/.glb source was found on disk.
- **P1 gameplay loop:** street objectives exist; fuller 10-minute onboarding chain is pending (not authorised).
- **P2 living city:** pedestrians / vehicles / vendors / weather — content pending.
- **Parked (not authorised):** EBAIF↔IronHaven bridge (see `../integration/STATUS.md` and the
  `wip/ebaif-bridge-wiring-2026-12-27` branch); multiplayer authority / shared-world deployment
  (documented in `../docs/deployment-readiness.md`).

## Historical docs note

`DEPLOYMENT_STATUS.md` (old manus URL) and `SHIP.md` describe earlier deployment states; the
current live URL per `SHIP.md` is https://ironhaven-aimmo.vercel.app (alias `ironhaven.cc`).
