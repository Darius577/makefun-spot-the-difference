# TWINLIGHT — the right picture is five minutes later, and lying about it

[![make.fun · best-spot-the-difference-game-20261215-0400](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/Darius577/makefun-spot-the-difference/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/Darius577/makefun-spot-the-difference/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

Made for the make.fun bounty **"Make the best spot the difference game"**
([best-spot-the-difference-game-20261215-0400](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)).

**60 scenes · 12 locales · 10 ways to lie · 420 differences · 3,540 scene objects**

Every scene shows the same place twice: *Earlier* on the left, *Five
minutes later* on the right. The later picture is lying — things
vanished, appeared, changed colour, grew, moved, turned around,
started leaning, gained patterns, lit up or went dark, or quietly
doubled. Find every lie before the light runs out.

## How to play

- **Click a difference in either picture** — the gold marker lands on
  both panels at once, and the big counter at the top drops.
- **Wrong clicks crack the mirror**: −5 seconds each, and three
  cracks shatter the scene (the red rings then show what was hiding).
- **Streaks pay**: consecutive finds are worth more; the chime climbs
  with your streak.
- **The firefly hint** (3 per scene, −150 points) circles one unfound
  lie — it behaves, but it is not free.
- **The atlas**: 12 locales (Harbor Dawn, Night Market, Lantern
  Festival, Mountain Observatory, Clockwork Town, …), each visited
  five times from first light to deep dusk. Later visits hide more
  lies (5 → 9) in less time (150s → 90s), and the later picture
  itself darkens and lights its lamps. Clear scenes for up to
  3 stars each — 180 in all. Progress persists locally.
- Every clear screen lists the answer key in plain sentences
  ("The lighthouse lit up"), so every lie can be audited as fair.

## Controls

- Mouse / touch: click either picture; buttons for Atlas, Hint, Pause.
- Keyboard: arrows move the crosshair (Tab switches panel),
  Enter/Space marks, H hint, P pause, M mute, Esc atlas.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
# or just open game/index.html in Chrome — fully offline, no requests
node test.mjs        # rules + content audit (all 60 scenes, 420 lies)
node playthrough.mjs # headless-Chrome playthrough, zero page errors
node shots.mjs       # regenerate the 4 screenshots (1280×800 JPEG)
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build dossier
```

`?scene=N` (1–60) jumps straight into a scene; `?shot=cover|deep|hint|clear`
reaches the screenshot moments through the real rules.

## How it is built

Pure static files under `game/`, no build step, no network, no image
or audio assets — every picture is canvas paths, every sound is
WebAudio synthesis. Scenes are seeded procedural generation: one
object list per scene (`game/src/scenes.js`, ~59 objects each), and
`game/src/differences.js` tells the lies on a copy for the right
panel, each scene using distinct lie types. Rules
(`game/src/state.js`) are pure and shared verbatim between the
browser and the Node tests; rendering (`game/src/render.js`) is a
painter per object kind (41 kinds). The scale numbers in the title
come from `game/src/config.js` and are asserted against the
generator for all 60 scenes in `test.mjs` — nothing is hand-counted.
