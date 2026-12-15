// Twinlight rules + content audit (Node, no browser):
//   node test.mjs
// Verifies the title's numbers against the generator for all 60
// scenes, then drives the state machine through win, crack-out,
// timeout, hint and pause paths.
import assert from 'node:assert/strict';
import { LOCALES, VISITS, DIFF_TYPES, SCENE_COUNT, totalDifferences, titleLine, sceneInfo } from './game/src/config.js';
import { generateScene } from './game/src/scenes.js';
import { applyDifferences } from './game/src/differences.js';
import {
  createGame, startScene, clickAt, useHint, tick, remaining,
  MAX_CRACKS, HINTS_PER_SCENE, atlasProgress,
} from './game/src/state.js';
import { applyShot, SHOT_NAMES } from './game/src/shots.js';

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

// --- the scale claim is real ---
check('title numbers match config', () => {
  assert.equal(SCENE_COUNT, 60);
  assert.equal(LOCALES.length, 12);
  assert.equal(DIFF_TYPES.length, 10);
  assert.equal(totalDifferences(), 420);
  assert.match(titleLine(), /60 scenes · 12 locales · 10 ways to lie · 420 differences/);
});

let totalObjects = 0, totalDiffs = 0;
const typesSeen = new Set();
for (let i = 0; i < SCENE_COUNT; i++) {
  const scene = generateScene(i);
  const { right, diffs } = applyDifferences(scene);
  totalObjects += scene.objects.length;
  totalDiffs += diffs.length;
  assert.equal(diffs.length, sceneInfo(i).diffs, `scene ${i + 1} diff count`);
  assert.ok(scene.objects.length >= 45, `scene ${i + 1} density ${scene.objects.length}`);
  assert.ok(right.length >= scene.objects.length - 1);
  const kinds = new Set(scene.objects.map(o => o.kind));
  assert.ok(kinds.size >= 8, `scene ${i + 1} kind variety ${kinds.size}`);
  const sceneTypes = diffs.map(d => d.type);
  assert.equal(new Set(sceneTypes).size, sceneTypes.length, `scene ${i + 1} distinct lie types`);
  sceneTypes.forEach(t => typesSeen.add(t));
  for (const d of diffs) {
    assert.ok(d.x >= 0 && d.x <= 1 && d.y >= 0 && d.y <= 1, `scene ${i + 1} diff in panel`);
    assert.ok(d.r >= 0.05, 'click radius fair');
    assert.ok(d.label.length > 8, 'answer-key sentence');
  }
  // lies are spread out, not clustered in one corner
  for (let a = 0; a < diffs.length; a++) {
    for (let b = a + 1; b < diffs.length; b++) {
      assert.ok(Math.hypot(diffs[a].x - diffs[b].x, diffs[a].y - diffs[b].y) > 0.12,
        `scene ${i + 1} lies ${a}/${b} too close`);
    }
  }
  // determinism: regenerating yields the identical answer key
  const again = applyDifferences(generateScene(i));
  assert.deepEqual(again.diffs.map(d => [d.type, d.x, d.y]),
    diffs.map(d => [d.type, d.x, d.y]));
}
check(`all 60 scenes generate (${totalObjects} objects, ${totalDiffs} lies)`, () => {
  assert.equal(totalDiffs, 420);
});
check('all ten lie types actually occur', () => {
  assert.equal(typesSeen.size, 10);
});
check('difficulty rises across the five visits', () => {
  for (let v = 0; v < VISITS.length; v++) {
    assert.equal(sceneInfo(v).diffs, 5 + v);
    assert.equal(sceneInfo(v).seconds, 150 - v * 15);
  }
});

// --- state machine ---
check('start, find, streak and counter', () => {
  const g = startScene(createGame(), 0);
  assert.equal(g.mode, 'playing');
  assert.equal(remaining(g), 5);
  const ev = clickAt(g, g.diffs[0].x, g.diffs[0].y);
  assert.equal(ev.kind, 'found');
  assert.equal(remaining(g), 4);
  assert.equal(g.streak, 1);
  assert.ok(g.sceneScore > 100);
  // re-clicking a found lie is free
  assert.equal(clickAt(g, g.diffs[0].x, g.diffs[0].y), null);
  assert.equal(g.cracks, 0);
});

check('wrong clicks crack, burn time, third shatters', () => {
  const g = startScene(createGame(), 7);
  // a point far from every lie
  let spot = null;
  outer: for (let x = 0.05; x < 1; x += 0.05) {
    for (let y = 0.05; y < 1; y += 0.05) {
      if (g.diffs.every(d => Math.hypot(d.x - x, d.y - y) > d.r + 0.05)) {
        spot = { x, y }; break outer;
      }
    }
  }
  assert.ok(spot);
  const t0 = g.timeLeft;
  for (let i = 1; i <= MAX_CRACKS; i++) {
    const ev = clickAt(g, spot.x, spot.y);
    assert.equal(ev.kind, i < MAX_CRACKS ? 'wrong' : 'shatter');
    assert.equal(g.cracks, i);
  }
  assert.equal(g.mode, 'shattered');
  assert.ok(g.timeLeft <= t0 - 10);
});

check('timeout shatters with reason dark', () => {
  const g = startScene(createGame(), 3);
  tick(g, g.timeLeft + 1);
  assert.equal(g.mode, 'shattered');
  assert.equal(g.lastEvent.reason, 'dark');
  assert.equal(g.timeLeft, 0);
});

check('hint costs, limits, and points at an unfound lie', () => {
  const g = startScene(createGame(), 20);
  clickAt(g, g.diffs[0].x, g.diffs[0].y);
  const before = g.sceneScore;
  const ev = useHint(g);
  assert.equal(ev.kind, 'hint');
  assert.ok(!g.found.has(ev.diff.id));
  assert.equal(g.hintsLeft, HINTS_PER_SCENE - 1);
  assert.ok(g.sceneScore <= before);
  useHint(g); useHint(g);
  assert.equal(useHint(g), null);
});

check('finding every lie clears with stars and time bonus', () => {
  const g = startScene(createGame(), 44); // deep dusk, 9 lies
  assert.equal(g.diffs.length, 9);
  tick(g, 30);
  for (const d of g.diffs) clickAt(g, d.x, d.y);
  assert.equal(g.mode, 'clear');
  assert.equal(g.lastEvent.stars, 3);
  assert.ok(g.lastEvent.timeBonus > 0);
  assert.ok(g.cleared.has(44));
  assert.equal(atlasProgress(g).cleared, 1);
});

check('pause freezes the clock', () => {
  const g = startScene(createGame(), 0);
  g.mode = 'paused';
  const t = g.timeLeft;
  tick(g, 10);
  assert.equal(g.timeLeft, t);
  assert.equal(clickAt(g, g.diffs[0].x, g.diffs[0].y), null);
});

check('screenshot scenes reach their pictured states', () => {
  for (const name of SHOT_NAMES) {
    const g = createGame();
    assert.equal(applyShot(g, name), true, name);
    if (name === 'cover') {
      assert.equal(g.found.size, 3);
      assert.ok(remaining(g) >= 3, 'cover keeps several unfound');
    }
    if (name === 'hint') assert.notEqual(g.hintDiffId, null);
    if (name === 'clear') assert.equal(g.mode, 'clear');
    if (name === 'deep') assert.equal(g.diffs.length, 9);
  }
});

console.log(`\n${passed} checks passed · ${totalObjects} scene objects · ${totalDiffs} lies across 60 scenes`);
