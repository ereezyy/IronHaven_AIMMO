# IronHaven_AIMMO — status record

> **Historical record — not the workspace's current-state board.** Current state and next steps
> live only in the [workspace README](../README.md). This file keeps the dated QA and delivery
> evidence from 27–28 December 2026.

_Last verified in this record: 2026-12-28 (pushed to main; Vercel auto-deployed)._

**State: ACTIVE — P0 complete; the two open QA items (30-min soak + before/after recordings) are now done.**
Remaining: jump/roll/slide animation clips (asset-blocked), wider onboarding, living-city content.

## Reconciled with the newest line (2026-12-27)

- Fetched `codex/verified-playable` @ `658efd8` from `C:\Users\User\dev\ih-verified` — 16 commits
  on top of old `main` `b8bd0cf` (camera spring, gunfeel, NPC visuals, locomotion, etc.).
- Local `main` fast-forwarded to `658efd8`, then on 2026-12-28 (after the user's "push all to
  main") was merged with the bridge WIP and pushed. The merge commit **`ee200e1`** joined the
  verified line with `wip/ebaif-bridge-wiring-2026-12-27`. Merge conflicts were fixed in
  `MMOGame.tsx` (kept both `bridge` and `rosterRef` props) and `NPCManager.tsx` (kept bridge
  telemetry + new animation states).
- Commit tips and deployment entries changed several times later that morning. They are
  deliberately not restated here as current facts: the dated [launch log](../docs/LAUNCH-PUSH-2026-12-28.md)
  records that sequence, and the [workspace README](../README.md) is the only current-state board.
- The old Codex gameplay patch was deliberately **not applied** — it targeted an older snapshot
  and is superseded by `codex/verified-playable`. It is archived at
  `../docs/external/ironhaven-codex-audit-2026-12-18/` for reference.

## Verification record (27–28 December 2026)

These are dated results, not a live check of the current checkout. Current repository facts
live in the [workspace README](../README.md).

| Check                   | Result                                            |
| ----------------------- | ------------------------------------------------- |
| `npm test` (vitest run) | **345 passed / 345**, 47 test files, 16.9 s       |
| `npx tsc --noEmit`      | clean (exit 0)                                    |
| `npm run build`         | succeeds in 6.32 s (Vite chunk-size warning only) |

## QA closeout delivered

- **30-minute soak:** 1,800.6 s, 0 page errors, 0 crashes, 0 context-loss events; 21 deaths all
  respawned; 1,452 shots; 6 zones. One non-fatal React warning ("Maximum update depth exceeded")
  was recorded once early; not reproduced in a 95 s rerun — tracked as an open follow-up.
  (Headless SwiftShader averaged 4.86 fps, software renderer only — not a GPU perf figure.)
- **Before/after recordings:** `qa/soak-2026-12-27/gameplay-before-old-main-2026-12-27.mp4`
  (old main b8bd0cf, 60.1 fps headed 3 s sample) and
  `qa/soak-2026-12-27/gameplay-after-2026-12-27.mp4` (merged line, 52.6 fps, 2 kills).
- Scripts, JSON evidence, screenshots and caveats: [`qa/soak-2026-12-27/README.md`](qa/soak-2026-12-27/README.md).
- QA session evidence from earlier: `qa/session-evidence/` (41 files).
- Full checklist: [`QA_STATUS.md`](QA_STATUS.md).

## Open work notes (as of 28 December 2026)

1. Investigate the intermittent "Maximum update depth exceeded" warning from the soak.
2. Jump / roll / slide animation clips still need authoring in Blender (no source clips on disk;
   `soldier.glb` has only Idle/Run/Walk/TPose; Blender 5.3 is installed).
3. Parked / not authorised: EBAIF bridge release (see `../integration/STATUS.md`), fuller
   10-minute onboarding loop, living-city content, multiplayer authority.

## Deployment record (27–28 December 2026)

- **https://ironhaven.cc** (alias https://ironhaven-aimmo.vercel.app) was first deployed manually
  from the clean `codex/verified-playable` line at `658efd8` on 27 December.
- On 28 December, pushes to `main` auto-deployed through Vercel's Git integration. The last
  recorded check in the dated [launch log](../docs/LAUNCH-PUSH-2026-12-28.md) was at 06:45 CT:
  HTTP 200 with entry `assets/index-D62Uhxn3.js`. That asset hash is a point-in-time record,
  not a live check made by this file.
- The full push, CI, dependency-audit and deployment sequence is in the dated launch log. For
  current state and next steps, use the [workspace README](../README.md).
