# IronHaven QA closeout — 2026-12-27

These are the two QA items that were still open: the 30-minute stability run and the
before/after gameplay recordings. Captured on the reconciled branch
(`wip/ebaif-bridge-wiring-2026-12-27`, merge `ee200e1` = `codex/verified-playable` 658efd8 +
EBAIF bridge WIP).

## 30-minute stability soak

- Script: [`soak.py`](soak.py); raw evidence: [`full.json`](full.json), [`full.log`](full.log),
  final frame: [`full-final.png`](full-final.png).
- Run: **2026-12-27 22:54:49 → 23:25:09 CT**, 1,800.6 s, Vite dev build, Playwright Chromium
  headless `--use-gl=swiftshader`, viewport 1280×800.
- Exercised: WASD+sprint+jump (242), 484 QA warp/aim cycles (0 failed), 1,452 shots,
  161 reloads, 80 weapon switches, real deaths and 21 respawns. Saw 6 zones: Spawn Sanctum,
  Open Streets, Dead Circuit, Blood Grid, Titan Crater, Neon Killbox. Kills 0 → 20, hunt kills 1.
- **Stability result: 1,800.6 s with 0 page errors, 0 crashes, 0 context-lost events.**
  JS heap 159.3 → 202.2 MB (limit 3,586 MB). 29 minute heartbeats; no missing data other than
  one skipped log line (28) from the wall-clock sampler.
- Performance note: headless SwiftShader averaged **4.86 fps** (4.45–5.95). That is a software
  renderer number — **not** comparable to the GPU target. The headed recording below measured
  **52.6 fps** over 3 s on the reconciled line vs **60.1 fps** on old main b8bd0cf (single 3 s samples).
- Console: 2 errors recorded, both early in the run:
  1. `WebSocket connection to ws://127.0.0.1:8765/ws refused` — expected: the parked EBAIF
     bridge is not running; the game falls back offline.
  2. `Warning: Maximum update depth exceeded` — one non-fatal React warning. It did **not**
     reproduce in a 95 s rerun on the merged line (only the WS error) nor in a 95 s run on the
     pristine `codex/verified-playable` line (2 deaths, 0 console errors). **Open follow-up:
     find this intermittent warning** / consider a React profiler pass.
- Warnings (9) are the expected offline Supabase notices and SwiftShader GL driver performance notes.

## Before / after gameplay recordings

| Clip                                                                                 | What it is                                                 | Details                                                                                                                                                                                              |
| ------------------------------------------------------------------------------------ | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`gameplay-before-old-main-2026-12-27.mp4`](gameplay-before-old-main-2026-12-27.mp4) | Old main `b8bd0cf` (before the verified-playable fee line) | 1280×720 H.264, ~63 s gameplay, headed Chromium, 60.1 fps (3 s sample), 0 console errors. Captured from a temporary worktree on 2026-12-27; see `gameplay-recording-before.json` and `before-*.png`. |
| [`gameplay-after-2026-12-27.mp4`](gameplay-after-2026-12-27.mp4)                     | Reconciled line `ee200e1`                                  | 1280×720 H.264, 93.8 s, headed Chromium, 52.6 fps (3 s sample), 66 shots, 2 kills, 0 page errors. See `gameplay-recording.json` and `clip-*.png`.                                                    |

Recordings were made with Playwright `record_video_dir`; frames are screen captures of a headed
Chromium. The original "before" recording never existed, so the before clip was re-created
from the old main commit on 2026-12-27. Both encode at 25 fps in the container. The after clip's
single console error is the same expected offline EBAIF WebSocket connection refusal.

## How to rerun

```powershell
# start the dev server first (repo root):
node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5173 --strictPort
# then:
python qa/soak-2026-12-27/soak.py 1800 full
python qa/soak-2026-12-27/record_gameplay.py 70
```

`soak.py` needs the DEV-only `window.__ihQa` hook (dev server, not the production build).
Scratch smoke files and raw WebM encodes were moved to `_archive/logs/ih-qa-preflight/` and
`_archive/video-raw-before/` after the final runs (see `_archive/cleanup-manifest.csv`).
