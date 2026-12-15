// Twinlight's whole scale claim lives here and nowhere else: the
// title line, the dossier counts, the level map and the generator
// all read these numbers, so they can never drift apart.
//
// The premise: the right-hand picture is the same place five
// minutes later, and it is lying about what changed. Twelve
// locales, five visits each (dawn to deep dusk), ten ways for the
// later picture to lie.

export const GAME_NAME = 'TWINLIGHT';
export const TAGLINE = 'the right picture is five minutes later — and lying about it';

export const DIFF_TYPES = [
  { id: 'vanish',  name: 'Vanished',   blurb: 'it was there, then it was not' },
  { id: 'appear',  name: 'Appeared',   blurb: 'something new slipped in' },
  { id: 'recolor', name: 'Recoloured', blurb: 'same shape, wrong colour' },
  { id: 'resize',  name: 'Resized',    blurb: 'it grew, or shrank, in five minutes' },
  { id: 'shift',   name: 'Shifted',    blurb: 'it moved when nobody watched' },
  { id: 'flip',    name: 'Mirrored',   blurb: 'facing the other way now' },
  { id: 'tilt',    name: 'Tilted',     blurb: 'leaning like it heard a secret' },
  { id: 'pattern', name: 'Patterned',  blurb: 'stripes or spots it never had' },
  { id: 'glow',    name: 'Lit / Unlit', blurb: 'a light went on, or out' },
  { id: 'twin',    name: 'Doubled',    blurb: 'one became two' },
];

// Each locale: palette for the two moments (early / five-minutes-
// later), the ground line, and the object kinds that live in each
// band of the picture. `water` locales get a reflective lower band.
export const LOCALES = [
  { id: 'harbor', name: 'Harbor Dawn', sky: ['#2b4a7a', '#f2a65a'], skyLate: ['#24365e', '#e07a4e'],
    hill: '#35506e', ground: '#27435f', water: '#1d4e5f', accent: '#ffd98a',
    skyKinds: ['sun', 'cloud', 'bird', 'kite'], midKinds: ['lighthouse', 'house', 'pine', 'lamp'],
    groundKinds: ['boat', 'wave', 'buoy', 'crate', 'gull'] },
  { id: 'village', name: 'Pine Village', sky: ['#7fb2d9', '#f7e3b0'], skyLate: ['#6b93c4', '#f2c98a'],
    hill: '#5d8a5a', ground: '#4a7a4c', accent: '#fff3c4',
    skyKinds: ['sun', 'cloud', 'bird', 'balloon'], midKinds: ['house', 'pine', 'windmill', 'tower'],
    groundKinds: ['tree', 'fence', 'flower', 'mushroom', 'cat', 'lamp'] },
  { id: 'market', name: 'Night Market', sky: ['#1d2340', '#5a3a6e'], skyLate: ['#161a33', '#4a2f5e'],
    hill: '#2c2a4a', ground: '#3a3358', accent: '#ffb35c',
    skyKinds: ['moon', 'star', 'lantern', 'bird'], midKinds: ['stall', 'house', 'tower', 'lamp'],
    groundKinds: ['crate', 'lantern', 'umbrella', 'cat', 'flower', 'stool'] },
  { id: 'oasis', name: 'Desert Oasis', sky: ['#e8a34e', '#f7d9a0'], skyLate: ['#d98a42', '#f0c184'],
    hill: '#d9a05b', ground: '#c98f45', water: '#3a9a8c', accent: '#fff0c0',
    skyKinds: ['sun', 'cloud', 'bird'], midKinds: ['palm', 'tent', 'rock', 'cactus'],
    groundKinds: ['cactus', 'rock', 'flower', 'jar', 'cat', 'palm'] },
  { id: 'snow', name: 'Snow Cabin', sky: ['#a8c4de', '#eef4fa'], skyLate: ['#8fb0d0', '#dfeaf6'],
    hill: '#cfe0ee', ground: '#e8f1f8', accent: '#ffffff',
    skyKinds: ['moon', 'cloud', 'star', 'bird'], midKinds: ['house', 'pine', 'lamp', 'tower'],
    groundKinds: ['snowman', 'pine', 'fence', 'mushroom', 'cat', 'lantern'] },
  { id: 'coral', name: 'Coral Cove', sky: ['#3a8ab5', '#bfe8dd'], skyLate: ['#2f7499', '#a8dcc9'],
    hill: '#2a7a8c', ground: '#f0dcb0', water: '#1f7a94', accent: '#ffe9a8',
    skyKinds: ['sun', 'cloud', 'gull', 'kite'], midKinds: ['palm', 'lighthouse', 'rock', 'umbrella'],
    groundKinds: ['shell', 'boat', 'wave', 'fish', 'crab', 'buoy'] },
  { id: 'orchard', name: 'Autumn Orchard', sky: ['#d98a5a', '#f7e0b0'], skyLate: ['#c4744a', '#efc98e'],
    hill: '#a86a3a', ground: '#8a5a30', accent: '#ffd98a',
    skyKinds: ['sun', 'cloud', 'bird', 'kite'], midKinds: ['tree', 'house', 'windmill', 'fence'],
    groundKinds: ['pumpkin', 'mushroom', 'crate', 'cat', 'flower', 'stool'] },
  { id: 'festival', name: 'Lantern Festival', sky: ['#2a1e4a', '#7a3a5e'], skyLate: ['#201638', '#65304e'],
    hill: '#3a2a5e', ground: '#46356e', water: '#2a3a6e', accent: '#ffcf7a',
    skyKinds: ['moon', 'star', 'lantern', 'balloon'], midKinds: ['pagoda', 'bridge', 'lamp', 'tree'],
    groundKinds: ['lantern', 'boat', 'wave', 'flower', 'cat', 'umbrella'] },
  { id: 'observatory', name: 'Mountain Observatory', sky: ['#141c3a', '#3a4a7a'], skyLate: ['#10162e', '#2f3e68'],
    hill: '#2c3a5e', ground: '#243254', accent: '#cfe4ff',
    skyKinds: ['moon', 'star', 'star', 'bird'], midKinds: ['observatory', 'pine', 'tower', 'lamp'],
    groundKinds: ['pine', 'rock', 'tent', 'lantern', 'cat', 'mushroom'] },
  { id: 'canal', name: 'Rainy Canal', sky: ['#5a708c', '#a8bccc'], skyLate: ['#4a607c', '#94aabe'],
    hill: '#4a5e72', ground: '#54687c', water: '#3a5a72', accent: '#ffe2a0',
    skyKinds: ['cloud', 'cloud', 'bird', 'lamp'], midKinds: ['house', 'bridge', 'lamp', 'tower'],
    groundKinds: ['boat', 'wave', 'umbrella', 'cat', 'crate', 'buoy'] },
  { id: 'meadow', name: 'Meadow Picnic', sky: ['#8ec9e8', '#fdf3c8'], skyLate: ['#7ab4dc', '#f7e3a8'],
    hill: '#7ab56a', ground: '#5f9e52', accent: '#fff7d0',
    skyKinds: ['sun', 'cloud', 'kite', 'balloon', 'bird'], midKinds: ['tree', 'windmill', 'house', 'fence'],
    groundKinds: ['flower', 'mushroom', 'umbrella', 'cat', 'stool', 'jar'] },
  { id: 'clockwork', name: 'Clockwork Town', sky: ['#4a3a5e', '#c47a4e'], skyLate: ['#3c2f4e', '#b06842'],
    hill: '#5e4a6e', ground: '#4e3e5e', accent: '#ffd98a',
    skyKinds: ['moon', 'cloud', 'balloon', 'star'], midKinds: ['clocktower', 'house', 'windmill', 'tower'],
    groundKinds: ['lamp', 'crate', 'cat', 'fence', 'jar', 'stool'] },
];

export const VISITS = ['First light', 'Morning', 'Midday', 'Golden hour', 'Deep dusk'];
export const SCENE_COUNT = LOCALES.length * VISITS.length; // 60

// Visit v (0..4) hides 5+v lies; five visits per locale therefore
// hold 5+6+7+8+9 = 35 lies, and the whole atlas holds 420.
export function diffsForVisit(visit) { return 5 + visit; }
export function totalDifferences() {
  return LOCALES.length * VISITS.reduce((sum, _v, i) => sum + diffsForVisit(i), 0);
}
export function secondsForVisit(visit) { return 150 - visit * 15; } // 150 .. 90

export function sceneInfo(index) {
  const locale = LOCALES[Math.floor(index / VISITS.length) % LOCALES.length];
  const visit = index % VISITS.length;
  return {
    index,
    locale,
    visit,
    visitName: VISITS[visit],
    title: `${locale.name} — ${VISITS[visit]}`,
    diffs: diffsForVisit(visit),
    seconds: secondsForVisit(visit),
  };
}

export function titleLine() {
  return `${GAME_NAME} — ${TAGLINE} · ${SCENE_COUNT} scenes · ` +
    `${LOCALES.length} locales · ${DIFF_TYPES.length} ways to lie · ` +
    `${totalDifferences()} differences`;
}
