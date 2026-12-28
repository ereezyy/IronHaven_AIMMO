# IronHaven_AIMMO — status

_Last verified: 2026-12-28 (pushed to main; Vercel auto-deployed)_

**State: ACTIVE — P0 complete; the two open QA items (30-min soak + before/after recordings) are now done.**
Remaining: jump/roll/slide animation clips (asset-blocked), wider onboarding, living-city content.

## Reconciled with the newest line (2026-12-27)

- Fetched `codex/verified-playable` @ `658efd8` from `C:\Users\User\dev\ih-verified` — 16 commits
  on top of old `main` `b8bd0cf` (camera spring, gunfeel, NPC visuals, locomotion, etc.).
- Local `main` fast-forwarded to `658efd8`, then on 2026-12-28 (after the user's "push all to
  main") advanced to **`30832cd`** and pushed (later CI/audit/bridge-gate commits bring main to `7c6b920`) to `origin/main`. That tip merges commit
  **`ee200e1`** (verified line + WIP
  bridge on `wip/ebaif-bridge-wiring-2026-12-27`; now same commit as main) bringing in the verified line while
  keeping the WIP EBAIF bridge. Merge conflicts fixed in `MMOGame.tsx` (kept both `bridge` and
  `rosterRef` props) and `NPCManager.tsx` (kept bridge telemetry + new animation states).
- Pushed. `origin/main` = **`7c6b920`** (after CI/audit/bridge-gate docs commits); both local repos are on `main` and clean.
- The old Codex gameplay patch was deliberately **not applied** — it targeted an older snapshot
  and is superseded by `codex/verified-playable`. It is archived at
  `../docs/external/ironhaven-codex-audit-2026-12-18/` for reference.

## Verified after the merge

| Check                   | Result                                            |
| ----------------------- | ------------------------------------------------- |
| `npm test` (vitest run) | **345 passed / 345**, 47 test files, 16.9 s       |
| `npx tsc --noEmit`      | clean (exit 0)                                    |
| `npm run build`         | succeeds in 6.32 s (Vite chunk-size warning only) |
| Working tree            | clean after commit                                |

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

## Still open

1. Investigate the intermittent "Maximum update depth exceeded" warning from the soak.
2. Jump / roll / slide animation clips still need authoring in Blender (no source clips on disk;
   `soldier.glb` has only Idle/Run/Walk/TPose; Blender 5.3 is installed).
3. Parked / not authorised: EBAIF bridge release (see `../integration/STATUS.md`), fuller
   10-minute onboarding loop, living-city content, multiplayer authority.

## Live production (2026-12-27)

- **https://ironhaven.cc** (alias https://ironhaven-aimmo.vercel.app) — first deployed manually from clean `codex/verified-playable` @ `658efd8` (entry `assets/index-BbDnw0CR.js`). After pushing `main` `30832cd` (verified line + bridge WIP + QA docs), Vercel's Git integration auto-deployed both `iron-haven-aimmo` and `ironhaven-aimmo` to production: `ironhaven.cc` now returns 200 with entry `assets/index-Dta_dGHS.js`; `/api/stripe-pass-status?playerId=test` → 200 `{active:false,expiresAt:0}`. To get back the clean verified-only build, roll back in Vercel to the `index-BbDnw0CR.js` deployment. The original preview deployment is Vercel-Auth protected.

