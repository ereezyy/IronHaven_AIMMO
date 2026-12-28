# IronHaven — The Badass Pass

**Date:** Dec 19, 2026 · **Base:** main @ fbe61ff (after 4c5520e boss/input/stim fixes, 4dc2c81 legacy cleanup)
**What this is:** creative direction, not an audit. Ordered by what a first-time player feels in the first 60 seconds and the first 5 minutes. The audit already covers correctness; this is about the game being _cool_.

## The pitch, in one line

**"Night city, wet streets, one tower on the horizon — and the street keeps score."**

Everything below serves that.

---

## Art direction

Current state: fog #0a0812 exp2, ambient 0.18, one cool key light, one red rim, ACES at 1.15, bloom 0.85 / threshold 0.25, chromatic aberration, noise, vignette, night HDRI, embers (Sparkles), rain/steam sprites. Good bones. What is missing is **colour story** and **landmarks**.

- **Palette (4 inks only):**
  - ink `#07070a` (background, panels)
  - sodium amber `#ffb066` (street, lamps, embers)
  - signal cyan `#3ad6ff` (corporate, UI tech, drones)
  - blood red `#c03a30` (danger, the Haven, your accent)
  - gold `#c9a15a` stays money/elite only.
- **The Spire.** One landmark: a 220 m emissive tower at the map centre, visible above every roofline from every district, with a slow rotating red beacon on top. It should be the first thing you see on spawn and a compass you can read without a minimap.
- **Signage.** A dead city is a city with no words on it. Add canvas-generated neon signs (no binary assets) on building faces near the main zones: single words and glyphs — NOODLE, 24H, MOTEL, REPAIR, VICE, 立入禁止, 電気. Emissive ×2–3 so bloom earns its cost. Every zone gets its own sign colour: Spawn Sanctum = cyan, Dead Circuit = amber, Blood Grid = red, Neon Killbox = magenta, Titan Crater = violet.
- **Wet asphalt.** Lower asphalt roughness at night only (0.85 → 0.45) and add ~12 flat "puddle" quads that read the emissive sign colours as vertical streaks (additive, alpha 0.15). Cheap, zero real reflections.
- **Light cones.** Street lamps get a translucent additive cone (alpha 0.05, radius 0.9, length 6) — instantly reads as "now from a game studio".
- **Fog by zone.** Lerp fog colour as the player crosses zones: spawn cool blue-black, Dead Circuit amber-tinted, Blood Grid red-tinted, Crater violet. 2-second transition, pure function of zoneAt().

---

## The first 60 seconds (the hook)

Tighten the cold path until a stranger understands the game without reading anything.

1. **Title card:** full-bleed key art (the existing `public/assets/ironhaven_title.png` or a live camera shot of the Spire), the word **IRONHAVEN** in the wordmark, a red bar, the line _"The city keeps score."_ One button: **ENTER THE HAVEN**.
2. **Cinematic length:** ≤ 10 s to first control; any key skips. A skip hint in the corner from frame one.
3. **Spawn staging:** face the Spire. 2 s fade from black with the zone title `SPAWN SANCTUM`. A single NPC with a beacon 12 m ahead calls out — the objective marker floats on them, not in a menu.
4. **HUD discipline — max 4 things at rest:**
   - bottom-left: HP + stamina (one grouped bar)
   - bottom-right: weapon name + ammo
   - top-left: ONE line of objective
   - top-centre: compass dot
     Everything else (quest log, skill tree, inventory, chat, leaderboard, minimap, stat panel, daily tasks) opens on demand and fades after 4 s idle.
5. **Honest states:** `OFFLINE · GHOSTS` and `1 ONLINE` must never both show. One connection chip, driven by one source.
6. **First fight target:** first enemy contact ≤ 45 s from ENTER, first reward ≤ 90 s. Daily Board does not auto-open over the world; it is a prompt on the world.

---

## Combat juice (this is what "feels trash" means)

Every item is local-only, pooled, and disabled at the `safe` gfx tier. Put the maths in pure modules under `src/game/` with vitest files.

| #   | Effect              | Spec                                                                                                                                                                                               |
| --- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Tracer**          | Quad/line from muzzle to hit point, additive, 140–180 m/s or instant, alpha 0.9 → 0 over 60–90 ms. Pool 16.                                                                                        |
| 2   | **Muzzle flash**    | Sprite (star, 0.35 m, 50 ms, additive) + pointLight intensity 3, distance 6, decay to 0 over 70 ms. Not a permanent light.                                                                         |
| 3   | **Hitmarker**       | Crosshair shows 4 ticks 120 ms on body, gold ticks + higher-pitch tick on headshot.                                                                                                                |
| 4   | **Damage numbers**  | Pooled sprite text at hit point, rise 0.8 m over 0.6 s, fade last 0.2 s. Crits gold and 1.4× size. Cap 12 live.                                                                                    |
| 5   | **Impact**          | Wall hit: 6–8 spark points (150 ms) + scorch decal (pool 32, fade after 20 s). Flesh hit: short red puff.                                                                                          |
| 6   | **Recoil + kick**   | Per-weapon: pistol pitch 0.9° / roll 0.25° / recover 90 ms; rifle 0.55° / 0.2° / 70 ms, shot cadence. Camera returns to aim, never drifts. Fire FOV pulse +0.8° for 40 ms.                         |
| 7   | **Hitstop**         | On kill only: local time-scale 0.08 for 45 ms, then 1.0. Never on hit.                                                                                                                             |
| 8   | **Kill confirm**    | Kill sound (already exists) + floating `+$150` in gold + kill feed line + 1-frame white flash on the victim.                                                                                       |
| 9   | **Enemy reaction**  | Hit flash (emissive white 1 frame), knockback 0.25 m away from shot, death: spin-and-sink 0.8 s rising 0.3 m, drops loot beacon.                                                                   |
| 10  | **Grenade**         | Real blast: flash light intensity 8 → 0 in 120 ms, expanding shockwave ring (radius 0 → 6 m, 250 ms, alpha 0.4), 16 debris points, camera kick 1.2° + shake 0.3 for 0.25 s, radial damage falloff. |
| 11  | **Reload**          | Gun lowers 20° over 120 ms, magazine swap beat, click-clack on finish, ammo counter ticks slot-by-slot in the last 40 ms.                                                                          |
| 12  | **Low HP**          | < 30 HP: heartbeat loop, vignette darkness 0.75 → 0.92 pulsing at 60 BPM, desaturate world 30 %.                                                                                                   |
| 13  | **Sprint/speed**    | HUD FOV driven by _actual_ speed (keyboard, stick, dash) not by key state: 75 → 80 over 250 ms. Footstep cadence scales with speed.                                                                |
| 14  | **Weapon identity** | Pistol = hard transient + 900 Hz body, single shot; Rifle = 220 Hz saw burst, 11 rounds/s; Grenade = thump. Same engine, different envelopes.                                                      |

**Ceiling:** all of the above in one `src/game/feedback.ts` (pure timing/state) + one `src/components/CombatFeedback.tsx` (pooled three.js objects). No allocation inside useFrame.

---

## Sound & score (zero binary assets, works offline)

`src/lib/gameAudio.ts` has 11 SFX + a city bed and no music. This is the single highest joy-per-line change available.

- **`src/lib/music.ts` — generative 3-state score**, WebAudio only:
  - **EXPLORE** (60 BPM): sub sine 55 Hz, low-pass pad cycling Dm → B♭ → F → C every 8 s, occasional bell pluck in D minor pentatonic.
  - **COMBAT** (120 BPM): four-on-floor kick, noise clap on 2 and 4, 16th saw arpeggio (Dm pentatonic), ducking 20 % on the kick.
  - **BOSS** (90 BPM half-time): detuned saw stabs, 32nd hats, octave bass.
  - Crossfade between states over 1.5–2 s. Driven by one `threat` signal: any aggro → COMBAT; boss alive → BOSS; else EXPLORE.
  - Master compressor, voice cap ≤ 24, one `setMusicState(state)` and one mute hook shared with the existing audio.
- **SFX additions:** footstep ×3 random variation (wet asphalt vs interior), landing thump, shell ding, UI hover + click, level-up chime, cash register on reward, heat alarm, boss roar.
- **Ambience:** keep the city bed; add a distant siren every 45–90 s random, rain layer tied to weather.

---

## Presentation systems

- **Boss as an event.** On boss aggro: letterbox bars slide in (80 ms), title card slams the boss name in from the right (_THE TITAN_ / _THE WRAITH_), boss HP bar with two phase pips appears top-centre, arena ring drawn on the ground (violet), music → BOSS. At 50 % HP: phase 2 — lights shift red, adds spawn, bar flashes. On death: slow-mo 0.25 for 400 ms, whiteout, music drops to a chord and silence.
- **District heat.** 0–5 pips shown only when heat > 0. A kill adds +1 in PvE zones (decays 1 per 30 s out of combat); safehouse clears. Heat 3+: patrol density up, siren in ambience, barks change. One source of truth in `src/game/heat.ts` + tests.
- **Contract chains.** Turn the Daily Board from a menu into a chain: 3 sequential jobs from the same NPC (_Dead Circuit_ → _Neon Killbox_ → _Titan Crater_), each unlocking the next with a real reward (cash, a weapon, a car). The third ends in the boss. Reuse the existing missions/economy data; don't build a new system.
- **Loot beacons.** Drops are vertical additive columns of gold light 0.25 m wide, 3 m tall, pulsing 0.9–1.1. Press F to collect. No floating icons.
- **Zone entry titles** already exist (LocationTitle): make them 1.5 s only, big tracking, thin rule underneath, then fade. One at a time.

---

## Copy voice

Gritty, clipped, second person. Never explain the game; talk like the street.

- Title: **IRONHAVEN** — _The city keeps score._
- Zone lines: Spawn Sanctum _"You're only safe on paper."_ · Dead Circuit _"The grid's dead. The competition isn't."_ · Blood Grid _"Two walk in. The grid keeps one."_ · Neon Killbox _"Everybody's watching. Everybody's armed."_ · Titan Crater _"Something built the crater."_
- Death screen: _"The Haven doesn't remember your name."_ + one button: **GET UP**.
- Rotation bait: _"Heat's up. Drones don't miss twice."_

Free to revise; keep the voice consistent in every new string.

---

## Order of work (ship each phase, don't batch)

| Phase           | Scope                                                                                                    | Done when                                                                                                                                    |
| --------------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Dignity**  | HUD ≤4 at-rest, one connection chip, title card, spawn staging, skip hint, Daily Board unlocks by prompt | Cold run: ENTER → control in ≤10 s, first objective visible without opening anything, screenshot shows ≤4 HUD groups                         |
| **2. Gun feel** | All 14 rows of the combat table                                                                          | Fire at wall → tracer + flash + decal; kill → hitstop + gold tick; grenade → blast ring + camera kick; unit tests for recoil/hitstop/pooling |
| **3. Score**    | `music.ts` 3 states + 8 SFX                                                                              | Aggro flips music to COMBAT within 1 s; boss → BOSS; mute kills everything                                                                   |
| **4. Look**     | Spire, signage, puddles, light cones, fog-by-zone                                                        | Screenshot from spawn shows the Spire and lit signage; fog colour changes crossing zones                                                     |
| **5. Event**    | Boss presentation, heat, drop beacons, zone titles                                                       | Boss aggro → letterbox + title + BOSS music; 3 kills → heat 3; drop beacon collectable                                                       |

**First commit if you only commit one thing:** Phase 2 rows 1, 2, 3, 5, 6 — tracer, muzzle, hitmarker, impact, recoil. That single diff is the difference between "demo" and "game".

---

## Guardrails

- No new binary assets or CDNs. Canvas textures, WebAudio, and existing GLBs only.
- Pool and instance everything; zero allocation inside `useFrame`; all effects off at gfx tier `safe`.
- Pure logic (recoil, hitstop, heat, threat, music state) lives in `src/game/` or `src/lib/` with vitest tests, not in components.
- Don't build on the Stripe Pass, PvP rewards or the runner-save migration during this pass — those are separate blockers.
- Don't claim anything is measured that wasn't.
- Every phase: `npm test`, `npm run build`, one focused commit, deploy, verify the live URL serves the new bundle.
