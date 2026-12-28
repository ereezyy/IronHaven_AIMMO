# WOW Pass — implementation plan

Design: `docs/superpowers/specs/2026-12-24-wow-pass-design.md`  
Branch: `codex/verified-playable` · no merge without Eddy

## Phase A — Cold-path audit (same day)

1. Boot local Vite, cold ENTER → spawn.
2. Note only concrete soft spots (facing, beacon, skip, broken control).
3. Fix or skip; commit only if code changes.

## Phase B — Prey swap

1. Download Quaternius Animated Animal Pack (CC0 glTF).
2. Vendor: Fox, Wolf/Husky, Stag, Bull (+ optional Deer) under `public/models/prey/` + LICENSE.
3. Map: street_rat→Fox, chrome_hound→Wolf, neon_stag→Stag, void_boar→Bull, drone_pest→procedural disc.
4. Rewrite `HuntLayer` for skinned GLTF + clips; keep `hunting.ts` pure.
5. Browser: shoot prey → money/xp; no T-pose.

## Phase C — Soldier blends

1. List clips in `soldier.glb`.
2. Fix idle/walk/run thresholds / pops; leave procedural aim/death/crouch.
3. Browser tape walk/run/shoot/die.

## Phase D — Evidence + push feature branch only
