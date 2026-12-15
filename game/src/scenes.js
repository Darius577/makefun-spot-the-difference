// Scene generation: one seeded object list per scene. The left
// picture draws it as-is; the right picture draws the same list
// after differences.js has told its lies. Coordinates are panel-
// relative (x, y in 0..1, s = size as a fraction of panel width),
// so rendering and click-testing share one geometry at any size.
import { rngFrom, hashSeed } from './random.js';
import { sceneInfo } from './config.js';

const PALETTES = {
  warm: ['#e4572e', '#f2a03d', '#f7d154', '#d94f6a', '#b5446e'],
  cool: ['#2e86ab', '#3aa99e', '#5b8e7d', '#4666a8', '#7a6fb0'],
  leaf: ['#3f7d44', '#5da85f', '#8fbc5a', '#2f6b4f', '#c98f2e'],
  pastel: ['#f2b8c6', '#a8d8ea', '#f7e3a1', '#b5e0b0', '#d9b8e8'],
  wood: ['#8a5a33', '#a06a3a', '#6e4525', '#b57e46'],
  stone: ['#8d99ae', '#6e7b8b', '#a8b2c1', '#5d6b7a'],
};
const KIND_PALETTE = {
  sun: 'warm', moon: 'pastel', cloud: 'pastel', star: 'warm', bird: 'cool',
  gull: 'pastel', kite: 'warm', balloon: 'warm', lantern: 'warm',
  lighthouse: 'warm', house: 'pastel', pine: 'leaf', lamp: 'stone',
  windmill: 'wood', tower: 'stone', stall: 'warm', palm: 'leaf',
  tent: 'warm', rock: 'stone', cactus: 'leaf', snowman: 'pastel',
  umbrella: 'warm', shell: 'pastel', crab: 'warm', pagoda: 'warm',
  bridge: 'wood', observatory: 'cool', clocktower: 'wood', tree: 'leaf',
  fence: 'wood', flower: 'warm', mushroom: 'warm', cat: 'stone',
  crate: 'wood', stool: 'wood', jar: 'cool', pumpkin: 'warm',
  boat: 'cool', wave: 'cool', buoy: 'warm', fish: 'cool',
};
const BIG = new Set(['lighthouse', 'house', 'windmill', 'tower', 'pagoda',
  'observatory', 'clocktower', 'stall', 'bridge', 'tent', 'palm', 'tree', 'pine']);
const SMALL = new Set(['star', 'flower', 'shell', 'mushroom', 'fish', 'wave', 'buoy']);
const GLOWABLE = new Set(['lamp', 'lantern', 'house', 'stall', 'lighthouse',
  'pagoda', 'clocktower', 'observatory', 'tent', 'tower']);
const FLIPPABLE = new Set(['bird', 'gull', 'boat', 'cat', 'fish', 'crab',
  'kite', 'windmill', 'palm', 'umbrella', 'lighthouse']);

export function kindTraits(kind) {
  return {
    big: BIG.has(kind), small: SMALL.has(kind),
    glowable: GLOWABLE.has(kind), flippable: FLIPPABLE.has(kind),
  };
}

function makeObject(rng, id, kind, x, y, s) {
  const palette = PALETTES[KIND_PALETTE[kind] || 'pastel'];
  return {
    id, kind, x, y, s,
    color: rng.pick(palette),
    color2: rng.pick(palette),
    flip: rng.chance(0.5) ? -1 : 1,
    tilt: rng.range(-0.04, 0.04),
    pattern: rng.chance(0.35) ? rng.pick(['stripes', 'dots', 'plain']) : 'plain',
    glow: GLOWABLE.has(kind) ? rng.chance(0.65) : false,
    seed: rng.int(1, 99999),
  };
}

// Scatter `count` objects of the given kinds inside a band, keeping
// a soft minimum distance so the picture reads as a place, not soup.
function scatter(rng, objects, kinds, count, band, sizeRange) {
  let placed = 0, guard = 0;
  while (placed < count && guard++ < count * 40) {
    const kind = rng.pick(kinds);
    const s = rng.range(sizeRange[0], sizeRange[1]) * (BIG.has(kind) ? 1.5 : SMALL.has(kind) ? 0.55 : 1);
    const x = rng.range(0.05, 0.95);
    const y = rng.range(band[0], band[1]);
    const tooClose = objects.some(o =>
      Math.abs(o.x - x) < (o.s + s) * 0.85 && Math.abs(o.y - y) < (o.s + s) * 0.7);
    if (tooClose && guard < count * 25) continue;
    objects.push(makeObject(rng, objects.length, kind, x, y, s));
    placed++;
  }
}

export function generateScene(index) {
  const info = sceneInfo(index);
  const rng = rngFrom(hashSeed('twinlight', index, info.locale.id));
  const objects = [];

  // Landmarks first: two big silhouettes anchor the composition and
  // give the eye (and the liar) something memorable to work with.
  const [first, second] = info.locale.midKinds;
  objects.push(makeObject(rng, 0, first, rng.range(0.16, 0.3), 0.56, rng.range(0.085, 0.105)));
  if (second && second !== first) {
    objects.push(makeObject(rng, 1, second, rng.range(0.68, 0.84), 0.58, rng.range(0.07, 0.09)));
  }
  // The visit shifts the light: later visits darken via skyLate and
  // light more lamps, which is exactly the five-minutes-later story.
  scatter(rng, objects, info.locale.skyKinds, 11, [0.07, 0.36], [0.035, 0.06]);
  scatter(rng, objects, info.locale.midKinds, 8, [0.42, 0.66], [0.04, 0.065]);
  scatter(rng, objects, info.locale.groundKinds, 24, [0.66, 0.94], [0.032, 0.055]);
  scatter(rng, objects, info.locale.groundKinds, 14, [0.6, 0.97], [0.02, 0.034]);

  if (info.visit >= 3) {
    for (const o of objects) if (GLOWABLE.has(o.kind) && rng.chance(0.8)) o.glow = true;
  }
  objects.sort((a, b) => a.y - b.y); // painter's order, far to near
  objects.forEach((o, i) => { o.id = i; });
  return { info, objects };
}

export function sceneObjectCount(index) {
  return generateScene(index).objects.length;
}
