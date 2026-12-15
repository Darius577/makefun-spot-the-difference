// Headless playthrough in a real browser: menu -> scene -> mouse
// finds -> wrong click -> keyboard mark -> hint -> pause -> clear
// -> next scene -> timeout shatter. Zero page errors required.
//   node playthrough.mjs
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchChrome } from './cdp.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const url = pathToFileURL(join(here, 'game', 'index.html')).href;
const page = await launchChrome();
let step = 0;
function ok(name, cond) {
  step++;
  console.log(`${cond ? 'ok' : 'FAIL'} ${step} - ${name}`);
  if (!cond) process.exitCode = 1;
}
const state = () => page.evaluate(`(() => {
  const g = window.__twinlight.game;
  return { mode: g.mode, scene: g.sceneIndex, found: g.found.size,
    diffs: g.diffs.length, cracks: g.cracks, hints: g.hintsLeft,
    hint: g.hintDiffId, score: g.sceneScore,
    first: g.diffs.find(d => !g.found.has(d.id)) || null,
    all: g.diffs.map(d => ({ x: d.x, y: d.y, r: d.r, found: g.found.has(d.id) })) };
})()`);
// panel geometry mirrors render.js PANELS
const toPx = (panel, x, y) => ({
  x: (panel ? 656 : 28) + x * 596,
  y: 116 + y * 620,
});

try {
  await page.navigate(url);
  await page.waitFor('window.__twinlight && window.__twinlight.game.mode === "menu"');
  ok('menu loads with zero errors so far', page.errors.length === 0);

  // click scene 39 cell (col 2, row 3 in the atlas grid)
  await page.click(64 + 2 * 98 + 44, 318 + 3 * 82 + 35);
  await page.waitFor('window.__twinlight.game.mode === "playing"');
  let s = await state();
  ok(`atlas click starts scene 39 with ${s.diffs} lies`, s.scene === 38 && s.diffs === 8);

  // mouse-find two lies, one on each panel
  for (const panel of [0, 1]) {
    s = await state();
    const p = toPx(panel, s.first.x, s.first.y);
    await page.click(p.x, p.y);
  }
  s = await state();
  ok('mouse finds on both panels mark the lie', s.found === 2 && s.score > 0);

  // wrong click far from every lie
  let spot = null;
  outer: for (let x = 0.05; x < 1; x += 0.04) {
    for (let y = 0.05; y < 1; y += 0.04) {
      if (s.all.every(d => Math.hypot(d.x - x, d.y - y) > d.r + 0.06)) {
        spot = { x, y }; break outer;
      }
    }
  }
  const wp = toPx(1, spot.x, spot.y);
  await page.click(wp.x, wp.y);
  s = await state();
  ok('wrong click cracks the mirror', s.cracks === 1);

  // keyboard: move crosshair onto a lie via the exposed cursor,
  // then mark with Enter (real key events)
  s = await state();
  await page.evaluate(`(() => { const g = window.__twinlight.game;
    const d = g.diffs.find(d => !g.found.has(d.id));
    g.cursor = { x: d.x, y: d.y, panel: 1 }; })()`);
  await page.key('ArrowRight', 'ArrowRight');
  await page.key('ArrowLeft', 'ArrowLeft');
  await page.key('Enter', 'Enter');
  s = await state();
  ok('keyboard arrows + Enter marks a lie', s.found === 3);

  await page.key('h', 'KeyH');
  s = await state();
  ok('H summons the firefly hint', s.hints === 2 && s.hint !== null);

  await page.key('p', 'KeyP');
  s = await state();
  ok('P pauses', s.mode === 'paused');
  await page.key('p', 'KeyP');
  s = await state();
  ok('P resumes', s.mode === 'playing');

  // finish the scene by clicking every remaining lie
  for (let guard = 0; guard < 12; guard++) {
    s = await state();
    if (s.mode !== 'playing' || !s.first) break;
    const p = toPx(1, s.first.x, s.first.y);
    await page.click(p.x, p.y);
    await new Promise(r => setTimeout(r, 60));
  }
  s = await state();
  ok('finding every lie clears the scene', s.mode === 'clear' && s.found === s.diffs);

  await page.key('Enter', 'Enter');
  s = await state();
  ok('Enter advances to the next scene', s.mode === 'playing' && s.scene === 39);

  // timeout path through the real tick
  await page.evaluate('window.__twinlight.tick(window.__twinlight.game, 9999)');
  s = await state();
  ok('running out of light shatters the scene', s.mode === 'shattered');

  await page.key('Escape', 'Escape');
  s = await state();
  ok('Escape returns to the atlas', s.mode === 'menu');

  ok(`zero page errors (${page.errors.length})`, page.errors.length === 0);
  if (page.errors.length) console.log(page.errors);
} finally {
  page.close();
}
console.log(process.exitCode ? '\nPLAYTHROUGH FAILED' : `\nplaythrough: ${step}/${step} passed`);
