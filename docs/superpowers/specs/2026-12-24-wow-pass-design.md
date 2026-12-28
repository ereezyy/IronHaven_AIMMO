# IronHaven WOW Pass (staged) — Design

**Date:** 2026-12-24  
**Branch:** `codex/verified-playable` (PR #160 lineage) — never push/merge `main` without Eddy  
**Status:** Approved 2026-12-24 (Eddy: continue with recommended path; builder defaults on PR placement / Phase C scope)

## Intent

First impression: _this kicks ass_. Then replace credibility-killing box prey with CC0 animated animals. Then harden character locomotion clips. Addictive loops stay on existing street-chain / combat; this pass is feel + look.

## Why

Cold players bounce when (1) the opening minute feels soft, (2) hunt “animals” are colored boxes (`HuntLayer`), (3) walk/aim/death hitch. Eddy chose staged both: cold-path WOW → free animal assets → animation solidity.

## Goals

1. Cold path (ENTER → first fight) feels intentional: Spire-facing spawn, disciplined HUD, Badass Pass combat juice still fires; fix only concrete first-60s soft spots found in browser.
2. Replace HuntLayer box meshes with Quaternius CC0 animated prey (Animated Animal Pack / poly.pizza, CC0).
3. Prey play idle/walk/run/attack/death from GLTF; scale/tint per `PREY` defs; no T-pose; death clip then existing respawn timing.
4. Audit `soldier.glb` CharacterModel blends; fix pops / missing actions / facing. No paid Mixamo.
5. LICENSE under `public/models/`; CI green; browser-verify hunt + cold path.

## Non-goals

- Full NPC cast replacement / VRM anime packs
- New districts, Stripe, PvP authority, runner-save migration
- FPS rewrite / multiplayer authority / recruiting playtesters
- Merging to `main`

## Anti-goals

- Shipping box animals next to “premium” claims
- Breaking kill→loot→chain evidence already closed
- Non-CC0 or heavy-attribution assets without Eddy OK
- Unbounded asset dump without preload/LOD discipline

## Constraints

- Stack: Node 22 / TS / React / Vite / R3F / Rapier / Zustand
- Prefer Quaternius CC0 Animated Animal Pack (glTF)
- Feature branch only; Eddy merges
- Clone skinned meshes per instance (`SkeletonUtils`); preload used prey only
- `safe` gfx tier may keep simplified meshes if load cost is high (**builder call**)

## Approaches

| #   | Approach                         | Tradeoff                                |
| --- | -------------------------------- | --------------------------------------- |
| 1   | Cold-path → animals → anim audit | Fastest credible WOW; **CHOSEN**        |
| 2   | Animals + characters dump        | Stronger art, slower, higher break risk |
| 3   | Procedural fauna only            | No binaries; never looks AAA            |

## Phases (ordered commits)

### A — Cold-path WOW gaps

Browser audit ENTER→spawn→first contact. Fix concrete soft spots only (spawn facing Spire, objective beacon readability, title/skip). **Builder call:** if audit finds nothing new beyond already-closed gates, skip commits and move to B the same day.

### B — Quaternius prey swap

Vendor selected animals under `public/models/prey/` + LICENSE. Map `PREY` ids → models (**builder call** on exact mapping and cyber emissive tint; **builder call:** `drone_pest` stays a procedural flying disc). Rewrite `HuntLayer` to `useGLTF` + `useAnimations`; keep `hunting.ts` pure. Verify shoot→kill→money/xp.

### C — Character animation solidity

**Builder call:** harden existing `soldier.glb` Idle/Walk/Run blends plus current procedural aim / death-collapse / crouch — do **not** require new humanoid GLBs or retarget in this pass. Browser tape walk/run/shoot/die.

### D — Evidence

Cold-path + hunt-kill screenshots/tape on feature branch. No merge.

## PR placement

**Builder call (default):** land as further commits on `codex/verified-playable` / PR #160 so one feel+look PR stays the review surface. Eddy may split a follow-up PR after review if binaries make #160 too heavy.

## Success

- Stranger’s first minute still hits Spire + fight juice; no idle Titan letterbox regression
- Hunt targets are clearly animals with motion, not boxes
- No T-pose / frozen death on player or prey in the verified tape
- CI lint/prettier/tests/build green; still no push to `main`
