# IronHaven — Badass Pass remaining polish

**Date:** 2026-12-22  
**Status:** Approved (Approach 1 — one branch, phase commits)  
**Checkout:** `C:\Users\User\dev\ih-verified` on `codex/verified-playable`  
**Creative source:** `docs/creative/2026-12-19-badass-pass.md`

## Intent

Finish the Badass Pass so a cold player feels a night city that keeps score — without touching Stripe Pass, PvP rewards, or runner-save migration (those stay audit blockers).

## Already shipped on this branch (do not rebuild)

- Combat juice: tracers, muzzle, hitmarker, impact, recoil, hitstop, damage numbers (`feedback.ts` + `CombatFeedback.tsx`)
- Score: 3-state generative music + threat mapping
- Look bones: Spire, neon signs, puddles/cones, fog-by-zone
- Events: boss title/HP/slow-mo, loot beacons, heat pure helpers (`heat.ts`)
- Landing: “The city keeps score.” / Enter the Haven
- Uncommitted WIP: relative mouse-look when pointer lock fails (`mouseLook.ts`)

## Still open (this design)

| Gap                 | Evidence                                         | Done when                                                                                                                |
| ------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| Mouse-look land     | Dirty tree vs HEAD                               | Tests pass; aim/fire work with lock denied                                                                               |
| HUD dignity         | `MMOHUD` + top systems strip still dense at rest | At rest ≤4 groups: HP/stamina, weapon/ammo, one objective, compass; extras on demand / fade                              |
| One connection chip | Strip mixes online + ghosts text with gfx/ai/pvp | Single chip: `N ONLINE` or `OFFLINE · GHOSTS`, never both meanings                                                       |
| Compass             | Missing                                          | Top-centre Spire bearing (dot or wedge), no full minimap required at rest                                                |
| Heat wired          | `addHeat` unused outside tests; HUD has no pips  | Kill in PvE → +1 heat; decay 1/30s OOC; pips when heat>0; heat≥3 raises patrol/siren                                     |
| Contract chain      | Daily board is parallel kinds                    | One 3-step chain: Dead Circuit → Neon Killbox → Titan Crater (boss), sequential unlock, reuse missions/economy           |
| Zone taglines       | `zones.ts` has labels only                       | Splash subtitle per zone from voice sheet; duration 1.5 s                                                                |
| Death voice         | Cutscene still “Wasted.”                         | Title: _The Haven doesn't remember your name._ Button/line: **GET UP**                                                   |
| Wet asphalt         | Ground roughness 0.82 / reflector 1              | Night roughness ~0.45 (or existing reflector path kept as the wet read); MOTEL sign added                                |
| SFX leftovers       | Many names exist                                 | Confirm wiring for shell, landing, level-up, cash, heat alarm, boss roar, distant siren cadence; add only what’s missing |

## Goals / non-goals

**Goals:** first 60 s readable; at-rest HUD calm; heat and contract chain playable; copy voice consistent; mouse-look WIP finished.

**Non-goals:** new binary assets/CDNs; Stripe/PvP authority; runner-save migration; performance rewrite; new districts; claiming FPS or multiplayer load numbers.

**Anti-goals:** another parallel HUD system; inventing market spend; shipping clutter “behind compact scale” instead of actually hiding it.

## Approaches

1. **One branch, phase commits (Recommended).** Stay on `codex/verified-playable`. Land mouse-look, then Dignity → Heat/contracts → Copy/look leftovers as focused commits. One draft PR to `main` when green.  
   _Tradeoff:_ large PR, but matches the creative doc’s ship-each-phase rhythm and keeps one playable tree.

2. **Stacked draft PRs per phase.** Same work, separate PRs (dignity / heat-chain / copy-look).  
   _Tradeoff:_ cleaner review; more merge friction while the tree already diverges from `main`.

3. **Rebase onto current `main` first, then polish.**  
   _Tradeoff:_ safer for CI history if `main` moved (Dependabot/CI fixes); costs a rebase fight before any feel work.

**Pick:** Approach 1 unless `origin/main` has diverged with required CI fixes — then rebase once (Approach 3) before phase commits.

## Builder calls (unless you override)

- Work only in `ih-verified`; do not edit `IronHaven_AIMMO` or `ih-opening` in this pass.
- Open a **draft** PR; never push to `main`.
- Compact HUD: when `lookActive`, hide minimap, street stats, systems strip, pass strip, help; keep the four at-rest groups.
- Compass points at Spire world origin (map centre), not north.
- Contract chain lives in `dailyBoard` / mission data as a small sequential list — not a new quest engine.
- Heat uses `src/game/heat.ts` as the only source; do not revive `CrimeSystem` heat for the MMO path.
- Guardrails from the creative doc stand: pool effects, no alloc in `useFrame`, effects off at gfx `safe`.

## Verification

Each phase: `npm test`, `npm run build`, browser cold path (ENTER → look → move → shoot → kill feedback).  
Dignity: screenshot/count of at-rest HUD groups.  
Heat: three kills → three pips.  
Chain: complete step 1 unlocks step 2 only.  
Death: new copy visible once.

## Out of this PR

Paid entitlement authority, PvP reward authority, per-runner saves, measured FPS work.
