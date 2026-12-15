// The lies. Given a scene's object list, produce the right-hand
// picture's object list plus the answer key: one entry per lie,
// with the click target (centre + radius, panel-relative) and a
// human sentence for the clear screen ("The lighthouse was
// recoloured"). Every scene uses distinct lie types, so a deep-
// dusk scene with nine lies shows nine of the ten ways to lie.
import { rngFrom, hashSeed } from './random.js';
import { DIFF_TYPES } from './config.js';
import { kindTraits } from './scenes.js';

const CONTRAST = ['#e4572e', '#2e86ab', '#f7d154', '#3aa99e', '#d94f6a',
  '#7a6fb0', '#5da85f', '#f2a03d', '#4666a8', '#b5446e'];

function eligible(type, obj) {
  const t = kindTraits(obj.kind);
  switch (type) {
    case 'glow': return t.glowable;
    case 'flip': return t.flippable;
    case 'twin': return !t.big;
    case 'vanish': return !t.big; // landmarks never vanish; too easy
    case 'pattern': return obj.s >= 0.03;
    default: return obj.s >= 0.026;
  }
}

function describe(type, obj) {
  const name = obj.kind.replace(/([a-z])([A-Z])/g, '$1 $2');
  switch (type) {
    case 'vanish': return `The ${name} vanished`;
    case 'appear': return `A ${name} appeared from nowhere`;
    case 'recolor': return `The ${name} changed colour`;
    case 'resize': return `The ${name} changed size`;
    case 'shift': return `The ${name} moved`;
    case 'flip': return `The ${name} turned around`;
    case 'tilt': return `The ${name} started leaning`;
    case 'pattern': return `The ${name} gained a pattern`;
    case 'glow': return `The ${name} ${obj.glow ? 'went dark' : 'lit up'}`;
    case 'twin': return `The ${name} doubled`;
    default: return `The ${name} changed`;
  }
}

export function applyDifferences(scene) {
  const { info, objects } = scene;
  const rng = rngFrom(hashSeed('lies', info.index, info.locale.id));
  const right = objects.map(o => ({ ...o }));
  const byId = new Map(right.map(o => [o.id, o]));
  const diffs = [];
  const usedIds = new Set();
  const types = rng.shuffle(DIFF_TYPES.map(t => t.id));

  const farFromOthers = (x, y) =>
    diffs.every(d => Math.hypot(d.x - x, d.y - y) > 0.2);

  for (const type of types) {
    if (diffs.length >= info.diffs) break;
    if (type === 'appear') {
      // Invent a newcomer in a quiet patch of the picture.
      for (let tries = 0; tries < 60; tries++) {
        const fromSky = rng.chance(0.4);
        const kind = rng.pick(fromSky ? info.locale.skyKinds : info.locale.groundKinds);
        const x = rng.range(0.08, 0.92);
        const y = fromSky ? rng.range(0.12, 0.34) : rng.range(0.66, 0.92);
        if (!farFromOthers(x, y)) continue;
        if (right.some(o => Math.hypot(o.x - x, o.y - y) < o.s + 0.035)) continue;
        const obj = {
          id: 1000 + diffs.length, kind, x, y, s: rng.range(0.038, 0.055),
          color: rng.pick(CONTRAST), color2: rng.pick(CONTRAST),
          flip: rng.chance(0.5) ? -1 : 1, tilt: 0,
          pattern: rng.pick(['plain', 'stripes', 'dots']),
          glow: kindTraits(kind).glowable, seed: rng.int(1, 99999),
        };
        right.push(obj);
        diffs.push({ id: diffs.length, type, x, y, r: Math.max(0.055, obj.s * 1.5),
          label: describe(type, obj), objectId: obj.id });
        break;
      }
      continue;
    }
    const candidates = rng.shuffle(objects.filter(o =>
      !usedIds.has(o.id) && eligible(type, o) && farFromOthers(o.x, o.y)));
    const target = candidates[0];
    if (!target) continue;
    usedIds.add(target.id);
    const obj = byId.get(target.id);
    let cx = obj.x, cy = obj.y;
    switch (type) {
      case 'vanish': {
        const at = right.indexOf(obj);
        if (at >= 0) right.splice(at, 1);
        break;
      }
      case 'recolor': {
        const fresh = CONTRAST.filter(c => c !== obj.color);
        obj.color = rng.pick(fresh); obj.color2 = rng.pick(fresh);
        break;
      }
      case 'resize': obj.s *= rng.chance(0.5) ? 1.5 : 0.6; break;
      case 'shift': {
        const dx = (obj.x < 0.5 ? 1 : -1) * rng.range(0.055, 0.075);
        obj.x += dx; cx = target.x + dx / 2; // midpoint: markable from either panel
        break;
      }
      case 'flip': obj.flip *= -1; break;
      case 'tilt': obj.tilt += (rng.chance(0.5) ? 1 : -1) * rng.range(0.22, 0.34); break;
      case 'pattern': obj.pattern = obj.pattern === 'stripes' ? 'dots' : 'stripes'; break;
      case 'glow': obj.glow = !obj.glow; break;
      case 'twin': {
        const copy = { ...obj, id: 2000 + diffs.length,
          x: Math.min(0.95, obj.x + obj.s * 1.9), seed: obj.seed + 7 };
        right.push(copy);
        cx = (obj.x + copy.x) / 2;
        break;
      }
    }
    diffs.push({ id: diffs.length, type, x: cx, y: cy,
      r: Math.max(0.055, target.s * 1.6),
      label: describe(type, target), objectId: target.id });
  }

  // Safety net: if a scene could not place enough distinct lies
  // (it should not happen), top up with recolours so the promised
  // count in the title is always the count on screen.
  let guard = 0;
  while (diffs.length < info.diffs && guard++ < 200) {
    const target = rng.pick(objects);
    if (usedIds.has(target.id) || !farFromOthers(target.x, target.y)) continue;
    usedIds.add(target.id);
    const obj = byId.get(target.id);
    if (!obj) continue;
    obj.color = rng.pick(CONTRAST.filter(c => c !== obj.color));
    diffs.push({ id: diffs.length, type: 'recolor', x: target.x, y: target.y,
      r: Math.max(0.055, target.s * 1.6),
      label: describe('recolor', target), objectId: target.id });
  }
  right.sort((a, b) => a.y - b.y);
  return { right, diffs };
}
