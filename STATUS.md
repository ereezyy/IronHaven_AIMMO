# IronHaven_AIMMO — status

_Last verified: 2026-12-27_

**State: ACTIVE — P0 complete, QA closeout pending (owner action).**

## Verified 2026-12-27

- `npm test` → **300 passed / 300** in 39 files (30.6 s).
- `npx tsc --noEmit` → clean.
- `npm run build` → succeeds (13.8 s); Vite warns some chunks exceed 900 kB.
- Working tree clean after committing WIP to branch `wip/ebaif-bridge-wiring-2026-12-27`
  (main untouched at `b8bd0cf`). No push.

## What changed in the workspace cleanup

- 41 QA scripts/screens that were loose in the workspace root now live in `qa/session-evidence/`.
- The old root `MISSION_STATUS.md` became `QA_STATUS.md` (updated with the new test numbers).
- Fixed nothing in game code; the committed WIP is the pre-existing uncommitted bridge wiring
  (MMOGame / NPCManager / npc.ts hooks + 3 `src/integration/ebaif*.ts` files), which passes
  the tests above. It is parked — not authorised for release.

## Open items

1. Run the **30-minute soak session** (QA item 14).
2. Record **before/after gameplay video** (QA item 16).
3. Jump / roll / slide animation clips still need Blender→GLB work (no source clip on disk).
4. Parked: EBAIF bridge completion, fuller onboarding chain, living-city content, multiplayer authority.

Full checklist and evidence: [`QA_STATUS.md`](QA_STATUS.md). Architecture/roadmap docs: `../docs/`.
