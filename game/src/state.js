// Pure rules for Twinlight — no canvas, no DOM, no clock of its
// own. The browser feeds it clicks and time steps; the Node test
// suite feeds it the same things and checks the same outcomes.
//
// The loop: find every lie before the light runs out. A find pays
// points scaled by your streak; a wrong click cracks the mirror
// (three cracks and the scene shatters) and burns five seconds.
// The firefly hint circles one unfound lie for a points fee.
import { generateScene } from './scenes.js';
import { applyDifferences } from './differences.js';
import { SCENE_COUNT, sceneInfo } from './config.js';

export const MAX_CRACKS = 3;
export const WRONG_TIME_PENALTY = 5;
export const HINT_COST = 150;
export const HINTS_PER_SCENE = 3;

export function createGame() {
  return {
    mode: 'menu', // menu | playing | paused | clear | shattered | atlas
    sceneIndex: 0,
    scene: null, right: [], diffs: [],
    found: new Set(), cracks: 0, streak: 0, bestStreak: 0,
    score: 0, sceneScore: 0, timeLeft: 0, elapsed: 0,
    hintsLeft: HINTS_PER_SCENE, hintDiffId: null, hintUntil: 0,
    lastEvent: null, // {kind:'found'|'wrong'|'hint'|'clear'|'shatter', ...}
    cleared: new Set(), stars: {}, totalScore: 0,
    cursor: { x: 0.5, y: 0.5, panel: 1 },
    muted: false,
  };
}

export function startScene(game, index) {
  const scene = generateScene(((index % SCENE_COUNT) + SCENE_COUNT) % SCENE_COUNT);
  const { right, diffs } = applyDifferences(scene);
  game.sceneIndex = scene.info.index;
  game.scene = scene;
  game.right = right;
  game.diffs = diffs;
  game.found = new Set();
  game.cracks = 0;
  game.streak = 0;
  game.bestStreak = 0;
  game.sceneScore = 0;
  game.timeLeft = scene.info.seconds;
  game.elapsed = 0;
  game.hintsLeft = HINTS_PER_SCENE;
  game.hintDiffId = null;
  game.lastEvent = { kind: 'start', at: 0 };
  game.mode = 'playing';
  return game;
}

export function remaining(game) {
  return game.diffs.length - game.found.size;
}

// A click in panel-relative coordinates on either picture. The
// same lie can be marked from the left or the right panel — the
// marker appears on both, because the lie is in the comparison.
export function clickAt(game, x, y) {
  if (game.mode !== 'playing') return null;
  const hit = game.diffs.find(d =>
    !game.found.has(d.id) && Math.hypot(d.x - x, (d.y - y) * 1.05) <= d.r);
  if (hit) {
    game.found.add(hit.id);
    game.streak += 1;
    game.bestStreak = Math.max(game.bestStreak, game.streak);
    const gained = 100 + (game.streak - 1) * 25 +
      Math.round(game.timeLeft / Math.max(1, game.scene.info.seconds) * 50);
    game.sceneScore += gained;
    if (game.hintDiffId === hit.id) game.hintDiffId = null;
    game.lastEvent = { kind: 'found', diff: hit, gained, at: game.elapsed };
    if (remaining(game) === 0) finishScene(game, true);
    return game.lastEvent;
  }
  // Clicking an already-found lie is a no-op, not a crack.
  const already = game.diffs.some(d =>
    game.found.has(d.id) && Math.hypot(d.x - x, d.y - y) <= d.r);
  if (already) return null;
  game.cracks += 1;
  game.streak = 0;
  game.timeLeft = Math.max(0, game.timeLeft - WRONG_TIME_PENALTY);
  game.sceneScore = Math.max(0, game.sceneScore - 40);
  game.lastEvent = { kind: 'wrong', x, y, cracks: game.cracks, at: game.elapsed };
  if (game.cracks >= MAX_CRACKS) finishScene(game, false, 'cracked');
  else if (game.timeLeft <= 0) finishScene(game, false, 'dark');
  return game.lastEvent;
}

export function useHint(game) {
  if (game.mode !== 'playing' || game.hintsLeft <= 0) return null;
  const unfound = game.diffs.filter(d => !game.found.has(d.id));
  if (!unfound.length) return null;
  game.hintsLeft -= 1;
  game.sceneScore = Math.max(0, game.sceneScore - HINT_COST);
  game.streak = 0;
  // The firefly prefers the lie you have walked past longest:
  // deterministically the first unfound in answer-key order.
  game.hintDiffId = unfound[0].id;
  game.hintUntil = game.elapsed + 4;
  game.lastEvent = { kind: 'hint', diff: unfound[0], at: game.elapsed };
  return game.lastEvent;
}

export function tick(game, dt) {
  if (game.mode !== 'playing') return game;
  game.elapsed += dt;
  game.timeLeft -= dt;
  if (game.hintDiffId !== null && game.elapsed > game.hintUntil) {
    game.hintDiffId = null;
  }
  if (game.timeLeft <= 0) {
    game.timeLeft = 0;
    finishScene(game, false, 'dark');
  }
  return game;
}

export function starsFor(game) {
  if (game.cracks === 0 && game.hintsLeft === HINTS_PER_SCENE) return 3;
  if (game.cracks <= 1) return 2;
  return 1;
}

function finishScene(game, won, reason = 'found-all') {
  if (won) {
    const timeBonus = Math.round(game.timeLeft) * 5;
    game.sceneScore += timeBonus;
    game.mode = 'clear';
    game.cleared.add(game.sceneIndex);
    const stars = starsFor(game);
    game.stars[game.sceneIndex] = Math.max(game.stars[game.sceneIndex] || 0, stars);
    game.totalScore += game.sceneScore;
    game.score = game.totalScore;
    game.lastEvent = { kind: 'clear', timeBonus, stars, at: game.elapsed };
  } else {
    game.mode = 'shattered';
    game.lastEvent = { kind: 'shatter', reason, at: game.elapsed };
  }
}

export function nextSceneIndex(game) {
  return (game.sceneIndex + 1) % SCENE_COUNT;
}

export function atlasProgress(game) {
  const stars = Object.values(game.stars).reduce((a, b) => a + b, 0);
  return { cleared: game.cleared.size, scenes: SCENE_COUNT, stars, maxStars: SCENE_COUNT * 3 };
}

export { sceneInfo };
