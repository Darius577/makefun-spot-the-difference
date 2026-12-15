# Twinlight build notes

Built 2026-12-15 after the contest opened (12:00 Beijing), for
best-spot-the-difference-game-20261215-0400 ($100 / 50 places,
deadline 2026-12-16 12:00 Beijing, blind rounds 12-15 18:00,
12-16 00:00 / 06:00 / 12:00).

## Design

- Named mechanic: the right picture is the same place **five
  minutes later, and lying about it** — later visits darken the
  right panel and light its lamps, so the premise is in the loop,
  not just the copy.
- Scale, all from `game/src/config.js` and asserted in tests:
  60 scenes (12 locales × 5 visits), 10 lie types, 420 differences
  (5+6+7+8+9 per locale), 3,540 generated scene objects.
- Pressure: timer per visit (150s→90s), wrong click = −5s + a
  mirror crack, 3 cracks shatter; firefly hint ×3 at −150 points;
  streak scoring; 1–3 stars per scene, 180-star atlas.

## Verification (all run before submission)

- `node test.mjs` — 11 checks: title numbers vs generator for all
  60 scenes (diff counts, distinct lie types per scene, spread,
  determinism), win / crack-out / timeout / hint / pause paths,
  screenshot scenes reach their pictured states.
- `node playthrough.mjs` — 13 steps in headless Chrome: menu →
  atlas click → mouse finds on both panels → wrong click → keyboard
  mark → hint → pause/resume → clear → next → timeout shatter →
  Esc; zero page errors.
- `node shots.mjs` — 4 screenshots, 1280×800 JPEG, each ≤256 KiB,
  eyeballed: cover shows both pictures, 3 gold markers, 5 still
  unfound, "5 LEFT" counter.
- `MAKEFUN_OUTPUT_DIR=out node main.ts` — dossier built with the
  kit's vendored `buildDossier`; vendor file byte-identical to kit.

## Files

- `game/` — the playable game (index.html, style.css, src/*.js:
  config, random, scenes, differences, state, render, audio, shots,
  main — one clear job each).
- `main.ts` — hand-in program; `serve.ts` — local static server.
- `test.mjs`, `playthrough.mjs`, `shots.mjs`, `cdp.mjs` — checks.
- `screenshots/` — 1-cover, 2-deep-dusk, 3-firefly-hint,
  4-every-lie-found.
