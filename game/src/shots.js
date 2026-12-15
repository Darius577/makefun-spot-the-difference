// Screenshot scenes (?shot=cover|deep|hint|clear). Each one drives
// the real rules — startScene, clickAt, useHint, tick — to reach
// the pictured moment, so a screenshot can never show a state the
// game itself cannot reach. The cover is the contract shot: two
// near-identical pictures, gold markers on found lies, several
// still unfound, and the big remaining counter.
import { startScene, clickAt, useHint, tick } from './state.js';

export const SHOT_NAMES = ['cover', 'deep', 'hint', 'clear'];

export function applyShot(game, name) {
  switch (name) {
    case 'cover': {
      // Lantern Festival at golden hour (scene 39): nine lies,
      // three already found, six still hiding.
      startScene(game, 38);
      tick(game, 24);
      for (const d of game.diffs.slice(0, 3)) clickAt(game, d.x, d.y);
      break;
    }
    case 'deep': {
      // Mountain Observatory, deep dusk (scene 45): the hardest
      // light, four found, a streak running.
      startScene(game, 44);
      tick(game, 41);
      for (const d of game.diffs.slice(0, 4)) clickAt(game, d.x, d.y);
      break;
    }
    case 'hint': {
      // Night Market midday (scene 13): the firefly is circling
      // an unfound lie while two markers already shine.
      startScene(game, 12);
      tick(game, 18);
      for (const d of game.diffs.slice(0, 2)) clickAt(game, d.x, d.y);
      useHint(game);
      break;
    }
    case 'clear': {
      // Harbor Dawn, first light (scene 1): every lie found, the
      // answer key and stars on the clear panel.
      startScene(game, 0);
      tick(game, 37);
      for (const d of game.diffs) clickAt(game, d.x, d.y);
      break;
    }
    default:
      return false;
  }
  return true;
}
