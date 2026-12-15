// Rendering: two framed pictures, a HUD that always shows how
// many lies remain, and markers that land on both panels at once.
// Everything is drawn with canvas paths — no images, no fonts
// beyond the system stack, no network.
import { GAME_NAME, TAGLINE, LOCALES, VISITS, titleLine, sceneInfo } from './config.js';
import { MAX_CRACKS, remaining, atlasProgress } from './state.js';

export const W = 1280, H = 800;
export const PANELS = [
  { x: 28, y: 116, w: 596, h: 620 },
  { x: 656, y: 116, w: 596, h: 620 },
];

export function panelPoint(panel, x, y) {
  const p = PANELS[panel];
  return { px: p.x + x * p.w, py: p.y + y * p.h };
}
export function toPanelCoords(px, py) {
  for (let i = 0; i < 2; i++) {
    const p = PANELS[i];
    if (px >= p.x && px <= p.x + p.w && py >= p.y && py <= p.y + p.h) {
      return { panel: i, x: (px - p.x) / p.w, y: (py - p.y) / p.h };
    }
  }
  return null;
}

export function buttonsFor(game) {
  if (game.mode === 'playing' || game.mode === 'paused') {
    return [
      { id: 'hint', x: 1032, y: 752, w: 104, h: 36, label: `✦ Hint ×${game.hintsLeft}` },
      { id: 'pause', x: 1148, y: 752, w: 104, h: 36, label: game.mode === 'paused' ? '▶ Resume' : '❚❚ Pause' },
      { id: 'menu', x: 28, y: 752, w: 104, h: 36, label: '☰ Atlas' },
    ];
  }
  if (game.mode === 'clear') {
    return [
      { id: 'next', x: 540, y: 648, w: 200, h: 48, label: 'Next scene →' },
      { id: 'menu', x: 340, y: 648, w: 170, h: 48, label: '☰ Atlas' },
      { id: 'replay', x: 770, y: 648, w: 170, h: 48, label: '↻ Replay' },
    ];
  }
  if (game.mode === 'shattered') {
    return [
      { id: 'replay', x: 540, y: 648, w: 200, h: 48, label: '↻ Try again' },
      { id: 'menu', x: 340, y: 648, w: 170, h: 48, label: '☰ Atlas' },
      { id: 'next', x: 770, y: 648, w: 170, h: 48, label: 'Skip →' },
    ];
  }
  return [];
}

export function menuCellRect(index) {
  const col = index % 12, row = Math.floor(index / 12);
  return { x: 64 + col * 98, y: 318 + row * 82, w: 88, h: 70 };
}

// ---------- small drawing helpers (unit space: -0.5..0.5) ----------
function circ(c, x, y, r, fill) {
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { c.fillStyle = fill; c.fill(); }
}
function rect(c, x, y, w, h, fill) { c.fillStyle = fill; c.fillRect(x, y, w, h); }
function tri(c, x1, y1, x2, y2, x3, y3, fill) {
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3);
  c.closePath(); c.fillStyle = fill; c.fill();
}
function line(c, x1, y1, x2, y2, stroke, w = 0.05) {
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2);
  c.strokeStyle = stroke; c.lineWidth = w; c.lineCap = 'round'; c.stroke();
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

// ---------- one painter per object kind ----------
const PAINTERS = {
  sun(c, o) {
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + o.seed % 10 * 0.02;
      line(c, Math.cos(a) * 0.34, Math.sin(a) * 0.34, Math.cos(a) * 0.5, Math.sin(a) * 0.5, '#f7c948', 0.07);
    }
    circ(c, 0, 0, 0.32, '#ffd94d'); circ(c, -0.08, -0.08, 0.2, '#ffe98a');
  },
  moon(c, o) {
    // crescent as a single path: outer arc, then the inner arc back
    c.beginPath();
    c.arc(0, 0, 0.34, Math.PI * 0.35, Math.PI * 1.65);
    c.arc(0.2, -0.06, 0.27, Math.PI * 1.55, Math.PI * 0.45, true);
    c.closePath();
    c.fillStyle = '#f4ecd8'; c.fill();
    circ(c, -0.16, 0.1, 0.045, '#ddd2b8');
    circ(c, -0.2, -0.14, 0.035, '#ddd2b8');
  },
  cloud(c, o) {
    const col = 'rgba(255,255,255,0.92)';
    circ(c, -0.22, 0.08, 0.2, col); circ(c, 0.02, -0.05, 0.27, col);
    circ(c, 0.26, 0.08, 0.19, col); rect(c, -0.4, 0.02, 0.8, 0.18, col);
  },
  star(c, o) {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const r = i % 2 ? 0.16 : 0.4;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      i ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.closePath(); c.fillStyle = '#ffe98a'; c.fill();
  },
  bird(c, o) {
    c.beginPath(); c.ellipse(-0.02, 0.08, 0.3, 0.17, -0.15, 0, Math.PI * 2);
    c.fillStyle = o.color; c.fill();
    tri(c, -0.28, 0.02, -0.52, -0.16, -0.44, 0.14, shade(o.color, 0.8));
    c.beginPath(); c.ellipse(-0.06, 0.02, 0.2, 0.1, -0.5, 0, Math.PI * 2);
    c.fillStyle = shade(o.color, 1.25); c.fill();
    circ(c, 0.26, -0.08, 0.13, o.color);
    tri(c, 0.37, -0.11, 0.54, -0.05, 0.37, 0.0, '#f2a03d');
    circ(c, 0.29, -0.11, 0.03, '#22304a');
  },
  gull(c, o) { PAINTERS.bird(c, { ...o, color: '#eef2f5' }); },
  kite(c, o) {
    tri(c, 0, -0.45, 0.3, -0.05, 0, 0.3, o.color);
    tri(c, 0, -0.45, -0.3, -0.05, 0, 0.3, o.color2);
    line(c, 0, 0.3, 0.12, 0.55, '#ffffff', 0.03);
    tri(c, 0.05, 0.42, 0.2, 0.38, 0.14, 0.52, o.color);
  },
  balloon(c, o) {
    for (let i = -2; i <= 2; i++) {
      c.beginPath();
      c.ellipse(i * 0.11, -0.14, 0.13, 0.3, 0, 0, Math.PI * 2);
      c.fillStyle = i % 2 ? o.color : o.color2; c.fill();
    }
    line(c, -0.16, 0.12, -0.1, 0.34, '#5d4630', 0.03);
    line(c, 0.16, 0.12, 0.1, 0.34, '#5d4630', 0.03);
    rect(c, -0.13, 0.34, 0.26, 0.18, '#8a5a33');
  },
  lantern(c, o) {
    if (o.glow) {
      const g = c.createRadialGradient(0, 0, 0.05, 0, 0, 0.85);
      g.addColorStop(0, 'rgba(255,190,90,0.55)'); g.addColorStop(1, 'rgba(255,190,90,0)');
      circ(c, 0, 0, 0.85, g);
    }
    c.beginPath(); c.ellipse(0, 0, 0.3, 0.38, 0, 0, Math.PI * 2);
    c.fillStyle = o.glow ? o.color : shade(o.color, 0.55); c.fill();
    for (const dx of [-0.16, 0, 0.16]) line(c, dx, -0.34, dx, 0.34, 'rgba(0,0,0,0.18)', 0.025);
    rect(c, -0.14, -0.46, 0.28, 0.09, '#5d4630');
    rect(c, -0.14, 0.37, 0.28, 0.09, '#5d4630');
    line(c, 0, 0.46, 0, 0.62, o.color2, 0.05);
  },
  lighthouse(c, o) {
    tri(c, -0.22, 0.5, -0.13, -0.28, 0.13, -0.28, '#f4f1ea');
    c.save(); c.beginPath();
    c.moveTo(-0.22, 0.5); c.lineTo(-0.13, -0.28); c.lineTo(0.13, -0.28); c.lineTo(0.22, 0.5);
    c.closePath(); c.clip();
    rect(c, -0.3, 0.08, 0.6, 0.17, o.color);
    rect(c, -0.3, -0.26, 0.6, 0.15, o.color);
    c.restore();
    rect(c, -0.17, -0.44, 0.34, 0.17, o.glow ? '#ffd94d' : '#3a4356');
    tri(c, -0.24, -0.44, 0.24, -0.44, 0, -0.62, shade(o.color, 0.8));
    if (o.glow) {
      const g = c.createRadialGradient(0, -0.35, 0.02, 0, -0.35, 0.8);
      g.addColorStop(0, 'rgba(255,220,120,0.5)'); g.addColorStop(1, 'rgba(255,220,120,0)');
      circ(c, 0, -0.35, 0.8, g);
    }
    rect(c, -0.07, 0.28, 0.14, 0.22, '#3a4356');
  },
  house(c, o) {
    rect(c, -0.36, -0.05, 0.72, 0.55, o.color);
    tri(c, -0.46, -0.05, 0.46, -0.05, 0, -0.48, shade(o.color2, 0.85));
    rect(c, 0.18, -0.42, 0.13, 0.26, shade(o.color, 0.7)); // chimney: flip shows
    rect(c, -0.1, 0.14, 0.2, 0.36, '#5d4630');
    const win = o.glow ? '#ffd94d' : '#33415c';
    rect(c, -0.3, 0.08, 0.16, 0.16, win);
    rect(c, 0.16, 0.08, 0.16, 0.16, win);
    line(c, -0.22, 0.08, -0.22, 0.24, 'rgba(0,0,0,0.25)', 0.02);
  },
  pine(c, o) {
    rect(c, -0.05, 0.28, 0.1, 0.24, '#5d4630');
    tri(c, -0.4, 0.32, 0.4, 0.32, 0, -0.12, shade(o.color, 0.85));
    tri(c, -0.32, 0.05, 0.32, 0.05, 0, -0.38, o.color);
    tri(c, -0.22, -0.2, 0.22, -0.2, 0, -0.58, shade(o.color, 1.15));
  },
  tree(c, o) {
    rect(c, -0.06, 0.1, 0.12, 0.42, '#6e4525');
    line(c, 0, 0.15, -0.24, -0.08, '#6e4525', 0.07);
    line(c, 0, 0.1, 0.26, -0.12, '#6e4525', 0.07);
    circ(c, -0.24, -0.18, 0.26, shade(o.color, 0.9));
    circ(c, 0.24, -0.2, 0.27, o.color);
    circ(c, 0, -0.38, 0.3, shade(o.color, 1.12));
    for (let i = 0; i < 5; i++) {
      const a = (o.seed + i * 73) % 360 * Math.PI / 180;
      circ(c, Math.cos(a) * 0.26, -0.24 + Math.sin(a) * 0.2, 0.045, '#e4572e');
    }
  },
  palm(c, o) {
    c.beginPath(); c.moveTo(0, 0.5);
    c.quadraticCurveTo(0.08, 0.1, 0.22, -0.28);
    c.strokeStyle = '#8a5a33'; c.lineWidth = 0.11; c.stroke();
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * (0.05 + i * 0.18);
      c.beginPath(); c.moveTo(0.22, -0.28);
      c.quadraticCurveTo(0.22 + Math.cos(a) * 0.34, -0.28 - Math.sin(a) * 0.3,
        0.22 + Math.cos(a) * 0.52, -0.28 - Math.sin(a) * 0.12 + 0.14);
      c.strokeStyle = o.color; c.lineWidth = 0.06; c.stroke();
    }
    circ(c, 0.16, -0.2, 0.07, '#6e4525'); circ(c, 0.3, -0.18, 0.06, '#6e4525');
  },
  lamp(c, o) {
    rect(c, -0.035, -0.2, 0.07, 0.72, '#2f3644');
    line(c, 0, -0.2, 0.2, -0.34, '#2f3644', 0.06);
    if (o.glow) {
      const g = c.createRadialGradient(0.22, -0.3, 0.02, 0.22, -0.3, 0.65);
      g.addColorStop(0, 'rgba(255,215,130,0.6)'); g.addColorStop(1, 'rgba(255,215,130,0)');
      circ(c, 0.22, -0.3, 0.65, g);
    }
    circ(c, 0.22, -0.3, 0.11, o.glow ? '#ffd94d' : '#8d99ae');
    rect(c, -0.12, 0.48, 0.24, 0.06, '#2f3644');
  },
  windmill(c, o) {
    tri(c, -0.26, 0.5, 0.26, 0.5, 0.1, -0.3, '#e8dcc4');
    tri(c, -0.26, 0.5, -0.1, -0.3, 0.1, -0.3, shade('#e8dcc4', 0.88));
    rect(c, -0.08, 0.24, 0.16, 0.26, '#5d4630');
    const rot = (o.seed % 40) * 0.02;
    for (let i = 0; i < 4; i++) {
      const a = rot + i * Math.PI / 2;
      const x = Math.cos(a) * 0.42, y = -0.34 + Math.sin(a) * 0.42;
      line(c, 0, -0.34, x, y, '#6e4525', 0.045);
      tri(c, x, y, x + Math.cos(a + 1.2) * 0.16, y + Math.sin(a + 1.2) * 0.16,
        x - Math.cos(a) * 0.12, y - Math.sin(a) * 0.12, o.color);
    }
    circ(c, 0, -0.34, 0.06, '#5d4630');
  },
  tower(c, o) {
    rect(c, -0.2, -0.3, 0.4, 0.82, o.color);
    for (let i = -1; i <= 1; i++) rect(c, i * 0.16 - 0.06, -0.46, 0.12, 0.18, shade(o.color, 0.85));
    const win = o.glow ? '#ffd94d' : '#33415c';
    rect(c, -0.07, -0.12, 0.14, 0.2, win);
    rect(c, -0.09, 0.26, 0.18, 0.26, '#3a4356');
    tri(c, 0, -0.46, 0, -0.66, 0.3, -0.56, o.color2);
  },
  clocktower(c, o) {
    rect(c, -0.19, -0.18, 0.38, 0.7, o.color);
    tri(c, -0.27, -0.18, 0.27, -0.18, 0, -0.52, shade(o.color2, 0.8));
    circ(c, 0, 0.02, 0.16, o.glow ? '#ffe98a' : '#f4f1ea');
    line(c, 0, 0.02, 0, -0.1, '#33415c', 0.03);
    line(c, 0, 0.02, 0.09, 0.06, '#33415c', 0.03);
    rect(c, -0.08, 0.3, 0.16, 0.22, '#3a4356');
  },
  pagoda(c, o) {
    rect(c, -0.16, 0.18, 0.32, 0.34, '#f0e2cc');
    rect(c, -0.13, -0.14, 0.26, 0.3, '#f0e2cc');
    rect(c, -0.1, -0.4, 0.2, 0.24, '#f0e2cc');
    for (const [y, w] of [[0.18, 0.52], [-0.14, 0.44], [-0.4, 0.36]]) {
      tri(c, -w / 2, y, w / 2, y, 0, y - 0.16, o.color);
    }
    const win = o.glow ? '#ffd94d' : '#33415c';
    rect(c, -0.05, 0.3, 0.1, 0.14, win);
    rect(c, -0.04, -0.05, 0.08, 0.12, win);
    line(c, 0, -0.56, 0, -0.68, o.color2, 0.04);
    circ(c, 0, -0.7, 0.045, o.color2);
  },
  observatory(c, o) {
    rect(c, -0.34, 0.08, 0.68, 0.44, o.color);
    c.beginPath(); c.arc(0, 0.1, 0.34, Math.PI, 0); c.closePath();
    c.fillStyle = shade(o.color, 1.2); c.fill();
    rect(c, -0.05, -0.26, 0.1, 0.36, '#22304a');
    c.save(); c.translate(0.05, -0.18); c.rotate(-0.6);
    rect(c, -0.05, -0.3, 0.1, 0.34, '#c8d4e4');
    rect(c, -0.07, -0.36, 0.14, 0.08, '#8d99ae');
    c.restore();
    const win = o.glow ? '#ffd94d' : '#22304a';
    rect(c, -0.24, 0.24, 0.13, 0.15, win);
    rect(c, 0.12, 0.24, 0.13, 0.15, win);
  },
  stall(c, o) {
    rect(c, -0.38, 0.02, 0.76, 0.14, '#8a5a33');
    rect(c, -0.34, 0.16, 0.08, 0.36, '#6e4525');
    rect(c, 0.26, 0.16, 0.08, 0.36, '#6e4525');
    for (let i = 0; i < 5; i++) {
      tri(c, -0.48 + i * 0.19, -0.08, -0.29 + i * 0.19, -0.08,
        -0.385 + i * 0.19, -0.34, i % 2 ? '#f4f1ea' : o.color);
    }
    for (let i = 0; i < 4; i++) circ(c, -0.27 + i * 0.18, -0.02, 0.07, [o.color2, '#f7d154', '#e4572e', '#5da85f'][i]);
    if (o.glow) { circ(c, -0.42, -0.16, 0.05, '#ffd94d'); circ(c, 0.42, -0.16, 0.05, '#ffd94d'); }
  },
  tent(c, o) {
    tri(c, -0.48, 0.42, 0.48, 0.42, 0, -0.4, o.color);
    tri(c, -0.16, 0.42, 0.16, 0.42, 0, -0.05, o.glow ? '#ffd94d' : shade(o.color, 0.55));
    line(c, 0, -0.4, 0, -0.56, '#5d4630', 0.035);
    tri(c, 0, -0.56, 0.2, -0.49, 0, -0.42, o.color2);
  },
  bridge(c, o) {
    c.beginPath(); c.arc(0, 0.42, 0.48, Math.PI, 0);
    c.strokeStyle = o.color; c.lineWidth = 0.13; c.stroke();
    c.beginPath(); c.arc(0, 0.42, 0.48, Math.PI, 0);
    c.strokeStyle = shade(o.color, 1.25); c.lineWidth = 0.04; c.stroke();
    for (const dx of [-0.36, -0.18, 0, 0.18, 0.36]) {
      const y = 0.42 - Math.sqrt(Math.max(0, 0.48 * 0.48 - dx * dx));
      line(c, dx, y, dx, y - 0.14, shade(o.color, 0.8), 0.035);
    }
    rect(c, -0.52, 0.38, 0.16, 0.14, shade(o.color, 0.75));
    rect(c, 0.36, 0.38, 0.16, 0.14, shade(o.color, 0.75));
  },
  rock(c, o) {
    c.beginPath();
    c.moveTo(-0.42, 0.34); c.lineTo(-0.3, -0.12); c.lineTo(-0.05, -0.34);
    c.lineTo(0.28, -0.2); c.lineTo(0.44, 0.34); c.closePath();
    c.fillStyle = o.color; c.fill();
    tri(c, -0.05, -0.34, 0.28, -0.2, 0.05, 0.34, shade(o.color, 1.18));
  },
  cactus(c, o) {
    rect(c, -0.11, -0.44, 0.22, 0.9, o.color);
    circ(c, 0, -0.44, 0.11, o.color);
    rect(c, -0.34, -0.16, 0.12, 0.34, o.color);
    rect(c, -0.34, 0.06, 0.24, 0.12, o.color);
    rect(c, 0.22, -0.28, 0.12, 0.4, shade(o.color, 0.9));
    rect(c, 0.1, -0.02, 0.24, 0.12, shade(o.color, 0.9));
    circ(c, 0, -0.56, 0.07, '#f2b8c6');
  },
  snowman(c, o) {
    circ(c, 0, 0.28, 0.3, '#ffffff'); circ(c, 0, -0.14, 0.21, '#ffffff');
    circ(c, -0.07, -0.2, 0.03, '#33415c'); circ(c, 0.07, -0.2, 0.03, '#33415c');
    tri(c, 0, -0.14, 0.24, -0.1, 0, -0.07, '#f28c28');
    rect(c, -0.2, -0.34, 0.4, 0.07, o.color);
    rect(c, -0.13, -0.52, 0.26, 0.2, shade(o.color, 0.85));
    line(c, -0.18, 0.05, -0.44, -0.14, '#6e4525', 0.045);
    line(c, 0.18, 0.05, 0.44, -0.2, '#6e4525', 0.045);
    circ(c, 0, 0.2, 0.035, '#33415c'); circ(c, 0, 0.36, 0.035, '#33415c');
  },
  umbrella(c, o) {
    c.beginPath(); c.arc(0, 0.02, 0.46, Math.PI, 0); c.closePath();
    c.fillStyle = o.color; c.fill();
    c.beginPath(); c.moveTo(0, -0.44); c.arc(0, 0.02, 0.46, -Math.PI / 2, -Math.PI / 6);
    c.closePath(); c.fillStyle = o.color2; c.fill();
    line(c, 0, 0.02, 0.06, 0.5, '#5d4630', 0.05);
    line(c, 0, -0.44, 0, -0.56, '#5d4630', 0.04);
  },
  shell(c, o) {
    c.beginPath(); c.arc(0, 0.18, 0.36, Math.PI, 0); c.closePath();
    c.fillStyle = o.color; c.fill();
    for (let i = -2; i <= 2; i++) line(c, 0, 0.18, i * 0.15, -0.14 + Math.abs(i) * 0.05, shade(o.color, 0.75), 0.03);
    circ(c, 0, 0.18, 0.08, shade(o.color, 1.2));
  },
  crab(c, o) {
    c.beginPath(); c.ellipse(0, 0.05, 0.3, 0.2, 0, 0, Math.PI * 2);
    c.fillStyle = o.color; c.fill();
    circ(c, -0.4, -0.16, 0.14, o.color); circ(c, 0.4, -0.16, 0.14, o.color);
    circ(c, -0.1, -0.16, 0.05, '#ffffff'); circ(c, 0.1, -0.16, 0.05, '#ffffff');
    circ(c, -0.1, -0.16, 0.025, '#22304a'); circ(c, 0.1, -0.16, 0.025, '#22304a');
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      line(c, s * 0.26, 0.12 + i * 0.05, s * 0.48, 0.24 + i * 0.09, shade(o.color, 0.85), 0.045);
    }
  },
  fence(c, o) {
    for (let i = -2; i <= 2; i++) {
      rect(c, i * 0.19 - 0.045, -0.3, 0.09, 0.68, o.color);
      tri(c, i * 0.19 - 0.045, -0.3, i * 0.19 + 0.045, -0.3, i * 0.19, -0.42, o.color);
    }
    rect(c, -0.48, -0.14, 0.96, 0.07, shade(o.color, 0.85));
    rect(c, -0.48, 0.14, 0.96, 0.07, shade(o.color, 0.85));
  },
  flower(c, o) {
    line(c, 0, 0.45, 0, -0.05, '#3f7d44', 0.05);
    c.beginPath(); c.ellipse(-0.13, 0.18, 0.13, 0.06, -0.6, 0, Math.PI * 2);
    c.fillStyle = '#5da85f'; c.fill();
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      circ(c, Math.cos(a) * 0.17, -0.16 + Math.sin(a) * 0.17, 0.12, o.color);
    }
    circ(c, 0, -0.16, 0.1, '#f7d154');
  },
  mushroom(c, o) {
    rect(c, -0.1, 0.02, 0.2, 0.4, '#f0e2cc');
    c.beginPath(); c.arc(0, 0.04, 0.42, Math.PI, 0); c.closePath();
    c.fillStyle = o.color; c.fill();
    circ(c, -0.18, -0.16, 0.07, 'rgba(255,255,255,0.85)');
    circ(c, 0.12, -0.26, 0.055, 'rgba(255,255,255,0.85)');
    circ(c, 0.24, -0.08, 0.045, 'rgba(255,255,255,0.85)');
  },
  cat(c, o) {
    c.beginPath(); c.ellipse(0, 0.18, 0.3, 0.24, 0, 0, Math.PI * 2);
    c.fillStyle = o.color; c.fill();
    circ(c, 0.22, -0.12, 0.19, o.color);
    tri(c, 0.08, -0.26, 0.16, -0.44, 0.24, -0.28, o.color);
    tri(c, 0.26, -0.3, 0.38, -0.44, 0.4, -0.24, o.color);
    circ(c, 0.16, -0.14, 0.03, '#22304a'); circ(c, 0.3, -0.14, 0.03, '#22304a');
    c.beginPath(); c.moveTo(-0.28, 0.28);
    c.quadraticCurveTo(-0.52, 0.1, -0.44, -0.24);
    c.strokeStyle = o.color; c.lineWidth = 0.09; c.stroke();
    line(c, -0.12, 0.38, -0.12, 0.48, shade(o.color, 0.8), 0.08);
    line(c, 0.14, 0.38, 0.14, 0.48, shade(o.color, 0.8), 0.08);
  },
  crate(c, o) {
    rect(c, -0.34, -0.3, 0.68, 0.68, o.color);
    rect(c, -0.34, -0.3, 0.68, 0.1, shade(o.color, 1.15));
    line(c, -0.34, -0.3, 0.34, 0.38, shade(o.color, 0.75), 0.05);
    line(c, 0.34, -0.3, -0.34, 0.38, shade(o.color, 0.75), 0.05);
    circ(c, -0.14, -0.4, 0.09, o.color2); circ(c, 0.08, -0.42, 0.09, '#e4572e');
    circ(c, 0.26, -0.38, 0.08, '#f7d154');
  },
  stool(c, o) {
    rect(c, -0.36, -0.22, 0.72, 0.12, o.color);
    rect(c, -0.3, -0.1, 0.09, 0.52, shade(o.color, 0.8));
    rect(c, 0.21, -0.1, 0.09, 0.52, shade(o.color, 0.8));
    rect(c, -0.3, 0.18, 0.6, 0.06, shade(o.color, 0.9));
    circ(c, 0.12, -0.32, 0.09, o.color2); // a cup left behind
  },
  jar(c, o) {
    c.beginPath();
    c.moveTo(-0.16, -0.36); c.lineTo(0.16, -0.36);
    c.quadraticCurveTo(0.38, -0.05, 0.3, 0.3);
    c.quadraticCurveTo(0.24, 0.46, 0, 0.46);
    c.quadraticCurveTo(-0.24, 0.46, -0.3, 0.3);
    c.quadraticCurveTo(-0.38, -0.05, -0.16, -0.36);
    c.closePath(); c.fillStyle = o.color; c.fill();
    rect(c, -0.18, -0.46, 0.36, 0.1, shade(o.color, 0.75));
    line(c, -0.3, 0.05, 0.3, 0.05, o.color2, 0.06);
    circ(c, 0, 0.22, 0.07, o.color2);
  },
  pumpkin(c, o) {
    for (const dx of [-0.2, 0, 0.2]) {
      c.beginPath(); c.ellipse(dx, 0.08, 0.24, 0.34, 0, 0, Math.PI * 2);
      c.fillStyle = dx ? shade(o.color, 0.92) : o.color; c.fill();
    }
    rect(c, -0.05, -0.42, 0.1, 0.18, '#3f7d44');
    tri(c, -0.16, -0.02, -0.04, -0.02, -0.1, 0.1, '#5d3310');
    tri(c, 0.04, -0.02, 0.16, -0.02, 0.1, 0.1, '#5d3310');
  },
  boat(c, o) {
    tri(c, 0.02, -0.52, 0.02, 0.08, 0.34, 0.08, '#f4f1ea');
    tri(c, -0.04, -0.4, -0.04, 0.08, -0.3, 0.08, o.color2);
    line(c, 0, -0.54, 0, 0.14, '#5d4630', 0.045);
    tri(c, 0, -0.54, 0.2, -0.47, 0, -0.4, o.color);
    c.beginPath();
    c.moveTo(-0.46, 0.14); c.lineTo(0.46, 0.14); c.lineTo(0.3, 0.42); c.lineTo(-0.3, 0.42);
    c.closePath(); c.fillStyle = o.color; c.fill();
    rect(c, -0.46, 0.14, 0.92, 0.07, shade(o.color, 1.2));
  },
  wave(c, o) {
    c.beginPath();
    c.moveTo(-0.48, 0.1);
    c.quadraticCurveTo(-0.24, -0.22, 0, 0.08);
    c.quadraticCurveTo(0.24, -0.22, 0.48, 0.1);
    c.strokeStyle = o.color; c.lineWidth = 0.1; c.stroke();
    c.beginPath();
    c.moveTo(-0.36, 0.3);
    c.quadraticCurveTo(-0.12, 0.06, 0.12, 0.28);
    c.strokeStyle = shade(o.color, 1.3); c.lineWidth = 0.07; c.stroke();
  },
  buoy(c, o) {
    tri(c, -0.24, 0.34, 0.24, 0.34, 0.12, -0.3, o.color);
    tri(c, -0.24, 0.34, -0.12, -0.3, 0.12, -0.3, shade(o.color, 1.15));
    rect(c, -0.17, -0.02, 0.34, 0.12, '#f4f1ea');
    circ(c, 0, -0.38, 0.09, o.color2);
    line(c, -0.3, 0.42, 0.3, 0.42, 'rgba(255,255,255,0.6)', 0.05);
  },
  fish(c, o) {
    c.beginPath(); c.ellipse(-0.05, 0, 0.34, 0.19, 0, 0, Math.PI * 2);
    c.fillStyle = o.color; c.fill();
    tri(c, 0.24, 0, 0.5, -0.22, 0.5, 0.22, shade(o.color, 0.85));
    circ(c, -0.24, -0.04, 0.045, '#ffffff');
    circ(c, -0.24, -0.04, 0.022, '#22304a');
    c.beginPath(); c.arc(-0.08, 0, 0.16, -1, 1);
    c.strokeStyle = shade(o.color, 0.75); c.lineWidth = 0.035; c.stroke();
    tri(c, -0.05, -0.16, 0.12, -0.3, 0.14, -0.12, o.color2);
  },
};

function drawObject(c, obj, panel) {
  const { px, py } = panelPoint(panel, obj.x, obj.y);
  const size = obj.s * PANELS[panel].w;
  c.save();
  c.translate(px, py);
  c.rotate(obj.tilt || 0);
  c.scale((obj.flip || 1) * size * 2, size * 2);
  const painter = PAINTERS[obj.kind] || PAINTERS.rock;
  painter(c, obj);
  if (obj.pattern === 'stripes' || obj.pattern === 'dots') {
    c.save();
    c.beginPath(); c.arc(0, 0, 0.34, 0, Math.PI * 2); c.clip();
    c.globalAlpha = 0.3;
    if (obj.pattern === 'stripes') {
      for (let i = -3; i <= 3; i++) rect(c, -0.5, i * 0.16 - 0.035, 1, 0.07, '#ffffff');
    } else {
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
        circ(c, i * 0.2 + (j % 2) * 0.1, j * 0.2, 0.045, '#ffffff');
      }
    }
    c.restore();
  }
  c.restore();
}

function rounded(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function drawPicture(c, game, panel, objects, late) {
  const p = PANELS[panel];
  const locale = game.scene.info.locale;
  c.save();
  rounded(c, p.x, p.y, p.w, p.h, 18);
  c.clip();
  const sky = c.createLinearGradient(0, p.y, 0, p.y + p.h * 0.72);
  const [top, horizon] = late ? locale.skyLate : locale.sky;
  sky.addColorStop(0, top); sky.addColorStop(1, horizon);
  c.fillStyle = sky; c.fillRect(p.x, p.y, p.w, p.h);
  // distant hills, seeded by locale so both panels agree
  c.fillStyle = locale.hill;
  c.beginPath();
  c.moveTo(p.x, p.y + p.h * 0.62);
  for (let i = 0; i <= 6; i++) {
    const hx = p.x + (p.w / 6) * i;
    const hy = p.y + p.h * (0.5 + 0.09 * Math.sin(i * 1.7 + locale.id.length));
    c.quadraticCurveTo(hx - p.w / 12, hy - 26, hx, hy + 18);
  }
  c.lineTo(p.x + p.w, p.y + p.h * 0.72);
  c.lineTo(p.x, p.y + p.h * 0.72);
  c.closePath(); c.fill();
  // ground or water
  c.fillStyle = locale.water || locale.ground;
  c.fillRect(p.x, p.y + p.h * 0.68, p.w, p.h * 0.32);
  if (locale.water) {
    c.fillStyle = locale.ground;
    c.beginPath();
    c.moveTo(p.x, p.y + p.h * 0.68);
    c.quadraticCurveTo(p.x + p.w * 0.5, p.y + p.h * 0.6, p.x + p.w, p.y + p.h * 0.68);
    c.lineTo(p.x + p.w, p.y + p.h * 0.76);
    c.quadraticCurveTo(p.x + p.w * 0.5, p.y + p.h * 0.7, p.x, p.y + p.h * 0.76);
    c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const wy = p.y + p.h * (0.8 + i * 0.028);
      c.beginPath();
      c.moveTo(p.x + 30 + (i % 3) * 70, wy);
      c.lineTo(p.x + 150 + (i % 3) * 70, wy);
      c.stroke();
    }
  }
  for (const obj of objects) drawObject(c, obj, panel);
  // five minutes later is a touch darker and warmer
  if (late) { c.fillStyle = 'rgba(40,20,60,0.10)'; c.fillRect(p.x, p.y, p.w, p.h); }
  c.restore();
  // frame + caption tab
  rounded(c, p.x, p.y, p.w, p.h, 18);
  c.strokeStyle = late ? '#e8a34e' : '#7fb2d9'; c.lineWidth = 4; c.stroke();
  const label = late ? 'FIVE MINUTES LATER' : 'EARLIER';
  c.font = '700 15px system-ui, sans-serif';
  const tw = c.measureText(label).width + 26;
  rounded(c, p.x + 14, p.y + 12, tw, 30, 15);
  c.fillStyle = 'rgba(16,20,38,0.78)'; c.fill();
  c.fillStyle = late ? '#ffcf7a' : '#bfe0f7';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(label, p.x + 14 + tw / 2, p.y + 28);
}

function drawMarkers(c, game, now) {
  for (const diff of game.diffs) {
    const found = game.found.has(diff.id);
    const reveal = game.mode === 'shattered' && !found;
    if (!found && !reveal && game.hintDiffId !== diff.id) continue;
    for (let panel = 0; panel < 2; panel++) {
      const { px, py } = panelPoint(panel, diff.x, diff.y);
      const r = Math.min(44, Math.max(25, diff.r * PANELS[panel].w * 0.82));
      if (found) {
        const pulse = game.lastEvent?.kind === 'found' && game.lastEvent.diff.id === diff.id
          ? 1 + 0.25 * Math.max(0, 1 - (game.elapsed - game.lastEvent.at) * 2) : 1;
        c.beginPath(); c.arc(px, py, r * pulse, 0, Math.PI * 2);
        c.strokeStyle = '#ffd94d'; c.lineWidth = 5; c.stroke();
        c.beginPath(); c.arc(px, py, r * pulse + 6, 0, Math.PI * 2);
        c.strokeStyle = 'rgba(255,217,77,0.35)'; c.lineWidth = 3; c.stroke();
        c.beginPath(); c.arc(px + r * 0.72, py - r * 0.72, 13, 0, Math.PI * 2);
        c.fillStyle = '#2f9e5f'; c.fill();
        c.strokeStyle = '#fff'; c.lineWidth = 3; c.lineCap = 'round';
        c.beginPath();
        c.moveTo(px + r * 0.72 - 6, py - r * 0.72);
        c.lineTo(px + r * 0.72 - 1, py - r * 0.72 + 5);
        c.lineTo(px + r * 0.72 + 7, py - r * 0.72 - 5);
        c.stroke();
      } else if (reveal) {
        c.beginPath(); c.arc(px, py, r, 0, Math.PI * 2);
        c.strokeStyle = '#ff5a5a'; c.lineWidth = 4;
        c.setLineDash([8, 6]); c.stroke(); c.setLineDash([]);
      } else if (game.hintDiffId === diff.id) {
        // the firefly: an orbiting spark with a soft dashed ring
        c.beginPath(); c.arc(px, py, r + 16, 0, Math.PI * 2);
        c.strokeStyle = 'rgba(255,240,170,0.75)'; c.lineWidth = 3;
        c.setLineDash([6, 8]); c.stroke(); c.setLineDash([]);
        const a = now * 3.2 + panel * 2;
        const fx = px + Math.cos(a) * (r + 16), fy = py + Math.sin(a) * (r + 16);
        const g = c.createRadialGradient(fx, fy, 1, fx, fy, 26);
        g.addColorStop(0, 'rgba(255,244,180,0.95)');
        g.addColorStop(1, 'rgba(255,244,180,0)');
        c.beginPath(); c.arc(fx, fy, 26, 0, Math.PI * 2);
        c.fillStyle = g; c.fill();
        c.beginPath(); c.arc(fx, fy, 5, 0, Math.PI * 2);
        c.fillStyle = '#fff7c8'; c.fill();
      }
    }
  }
  // wrong-click crack flash
  const ev = game.lastEvent;
  if (ev?.kind === 'wrong' && game.elapsed - ev.at < 0.7) {
    for (let panel = 0; panel < 2; panel++) {
      const { px, py } = panelPoint(panel, ev.x, ev.y);
      c.strokeStyle = `rgba(255,80,80,${1 - (game.elapsed - ev.at) / 0.7})`;
      c.lineWidth = 6; c.lineCap = 'round';
      c.beginPath();
      c.moveTo(px - 18, py - 18); c.lineTo(px + 18, py + 18);
      c.moveTo(px + 18, py - 18); c.lineTo(px - 18, py + 18);
      c.stroke();
    }
  }
}

function drawHud(c, game) {
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  c.fillStyle = '#ffd98a';
  c.font = '800 34px system-ui, sans-serif';
  c.fillText(GAME_NAME, 28, 36);
  c.fillStyle = '#c8d4e8';
  c.font = '500 16px system-ui, sans-serif';
  c.fillText(game.scene ? game.scene.info.title : TAGLINE, 28, 70);
  c.fillStyle = '#8fa3c4';
  c.font = '500 13px system-ui, sans-serif';
  c.fillText(`Scene ${game.sceneIndex + 1} of 60 · click either picture`, 28, 94);

  // the counter the whole game hangs on
  const left = remaining(game);
  rounded(c, 512, 14, 256, 78, 16);
  c.fillStyle = left === 0 ? '#2c4a2a' : left <= 2 ? '#5e2430' : '#1d2a4a'; c.fill();
  c.strokeStyle = left === 0 ? '#9fe8b0' : left <= 2 ? '#ff8a8a' : '#ffd94d';
  c.lineWidth = 2.5; c.stroke();
  c.textAlign = 'center';
  c.fillStyle = '#ffffff';
  c.font = '800 40px system-ui, sans-serif';
  c.fillText(`${left} LEFT`, 640, 44);
  // found pips
  const total = game.diffs.length;
  for (let i = 0; i < total; i++) {
    c.beginPath();
    c.arc(640 - (total - 1) * 13 + i * 26, 76, 8, 0, Math.PI * 2);
    c.fillStyle = i < game.found.size ? '#ffd94d' : 'rgba(255,255,255,0.22)';
    c.fill();
  }

  // timer, score, cracks, streak on the right
  c.textAlign = 'right';
  const secs = Math.max(0, Math.ceil(game.timeLeft));
  c.fillStyle = secs <= 15 ? '#ff8a8a' : '#ffffff';
  c.font = '800 34px system-ui, sans-serif';
  c.fillText(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, 1252, 36);
  const frac = game.scene ? game.timeLeft / game.scene.info.seconds : 1;
  rounded(c, 1052, 58, 200, 10, 5);
  c.fillStyle = 'rgba(255,255,255,0.15)'; c.fill();
  rounded(c, 1052, 58, Math.max(10, 200 * frac), 10, 5);
  c.fillStyle = secs <= 15 ? '#ff5a5a' : '#3aa99e'; c.fill();
  c.fillStyle = '#c8d4e8';
  c.font = '600 16px system-ui, sans-serif';
  const cracks = '✕'.repeat(game.cracks) + '○'.repeat(MAX_CRACKS - game.cracks);
  c.fillText(`Score ${game.sceneScore}   Streak ×${game.streak}   Mirror ${cracks}`, 1252, 88);
}

function drawButtons(c, game) {
  for (const b of buttonsFor(game)) {
    rounded(c, b.x, b.y, b.w, b.h, 12);
    c.fillStyle = b.id === 'next' || b.id === 'replay' ? '#e8a34e' : '#243254';
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = b.id === 'next' || b.id === 'replay' ? '#241a08' : '#e8eef8';
    c.font = '700 17px system-ui, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  }
  if (game.mode === 'playing' || game.mode === 'paused') {
    c.fillStyle = '#8fa3c4';
    c.font = '500 14px system-ui, sans-serif';
    c.textAlign = 'center';
    c.fillText('Wrong click: −5s and a mirror crack (3 shatter the scene) · H hint · P pause · Arrows + Enter to mark · M mute', 640, 770);
  }
}

function drawOverlay(c, game) {
  if (game.mode !== 'clear' && game.mode !== 'shattered' && game.mode !== 'paused') return;
  c.fillStyle = 'rgba(10,14,30,0.55)';
  c.fillRect(0, 0, W, H);
  rounded(c, 290, 150, 700, 560, 24);
  c.fillStyle = '#16203c'; c.fill();
  c.strokeStyle = game.mode === 'clear' ? '#ffd94d' : '#5a6b8c';
  c.lineWidth = 3; c.stroke();
  c.textAlign = 'center'; c.textBaseline = 'middle';
  if (game.mode === 'paused') {
    c.fillStyle = '#ffffff'; c.font = '800 44px system-ui, sans-serif';
    c.fillText('Paused', 640, 380);
    c.fillStyle = '#c8d4e8'; c.font = '500 18px system-ui, sans-serif';
    c.fillText('The later picture waits. It is good at waiting.', 640, 428);
    return;
  }
  const won = game.mode === 'clear';
  c.fillStyle = won ? '#ffd94d' : '#ff8a8a';
  c.font = '800 42px system-ui, sans-serif';
  c.fillText(won ? 'Every lie found!' : 'The light ran out', 640, 198);
  c.fillStyle = '#c8d4e8'; c.font = '500 17px system-ui, sans-serif';
  c.fillText(game.scene.info.title, 640, 236);
  if (won) {
    const stars = game.lastEvent?.stars || 1;
    c.font = '40px system-ui, sans-serif';
    c.fillStyle = '#ffd94d';
    c.fillText('★'.repeat(stars) + '☆'.repeat(3 - stars), 640, 282);
    c.fillStyle = '#ffffff'; c.font = '700 22px system-ui, sans-serif';
    c.fillText(`Score ${game.sceneScore}  ·  time bonus +${game.lastEvent?.timeBonus || 0}` +
      `  ·  best streak ×${game.bestStreak}`, 640, 326);
  } else {
    c.fillStyle = '#ffffff'; c.font = '700 22px system-ui, sans-serif';
    const reason = game.lastEvent?.reason === 'cracked'
      ? 'Three cracks — the mirror shattered.'
      : 'Darkness took the scene.';
    c.fillText(`${reason}  ${remaining(game)} lie${remaining(game) === 1 ? '' : 's'} still hidden (red rings).`, 640, 290);
  }
  // the answer key, in two columns — proof every lie was fair
  c.textAlign = 'left';
  c.font = '500 16px system-ui, sans-serif';
  game.diffs.forEach((d, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 340 + col * 330, y = 372 + row * 34;
    const found = game.found.has(d.id);
    c.fillStyle = found ? '#9fe8b0' : '#ff9a9a';
    c.fillText(`${found ? '✓' : '✕'} ${d.label}`, x, y);
  });
  const prog = atlasProgress(game);
  c.textAlign = 'center';
  c.fillStyle = '#8fa3c4'; c.font = '500 15px system-ui, sans-serif';
  c.fillText(`Atlas: ${prog.cleared}/${prog.scenes} scenes cleared · ${prog.stars}/${prog.maxStars} stars`, 640, 620);
}

function drawMenu(c, game, now) {
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#ffd98a';
  c.font = '800 72px system-ui, sans-serif';
  c.fillText(GAME_NAME, 640, 92);
  c.fillStyle = '#e8eef8';
  c.font = 'italic 500 24px Georgia, serif';
  c.fillText(TAGLINE, 640, 148);
  c.fillStyle = '#9fe8b0';
  c.font = '700 20px system-ui, sans-serif';
  c.fillText(titleLine().split('·').slice(1).join('·').trim(), 640, 190);
  c.fillStyle = '#c8d4e8';
  c.font = '500 17px system-ui, sans-serif';
  c.fillText('Click a lie in either picture to mark it on both. Wrong clicks crack the mirror; three cracks shatter the scene.', 640, 228);
  c.fillText('Pick a scene — each locale is visited five times, dawn to deep dusk, and the lies multiply as the light fades.', 640, 256);
  // locale names across the top of the grid
  c.font = '600 12px system-ui, sans-serif';
  LOCALES.forEach((locale, i) => {
    const r = menuCellRect(i);
    c.fillStyle = '#8fa3c4';
    const words = locale.name.split(' ');
    c.fillText(words[0], r.x + r.w / 2, 296);
    if (words[1]) c.fillText(words.slice(1).join(' '), r.x + r.w / 2, 310 - 14 + 14);
  });
  for (let i = 0; i < 60; i++) {
    const r = menuCellRect(i);
    const info = sceneInfo(i);
    const [top, horizon] = info.locale.sky;
    const g = c.createLinearGradient(0, r.y, 0, r.y + r.h);
    g.addColorStop(0, top); g.addColorStop(1, horizon);
    rounded(c, r.x, r.y, r.w, r.h, 10);
    c.fillStyle = g; c.fill();
    const cleared = game.cleared.has(i);
    c.strokeStyle = cleared ? '#ffd94d' : 'rgba(255,255,255,0.3)';
    c.lineWidth = cleared ? 3 : 1.5; c.stroke();
    c.fillStyle = 'rgba(10,14,30,0.55)';
    rounded(c, r.x + 6, r.y + r.h - 26, r.w - 12, 20, 8); c.fill();
    c.fillStyle = '#ffffff';
    c.font = '700 13px system-ui, sans-serif';
    c.fillText(`${i + 1} · ${info.diffs} lies`, r.x + r.w / 2, r.y + r.h - 16);
    if (cleared) {
      c.fillStyle = '#ffd94d'; c.font = '16px system-ui, sans-serif';
      c.fillText('★'.repeat(game.stars[i] || 1), r.x + r.w / 2, r.y + 16);
    }
  }
  const prog = atlasProgress(game);
  c.fillStyle = '#8fa3c4'; c.font = '500 16px system-ui, sans-serif';
  c.fillText(`Atlas progress: ${prog.cleared}/60 scenes · ${prog.stars}/180 stars · ` +
    `visits: ${VISITS.join(' → ')} · press Enter for scene 1`, 640, 762);
}

export function draw(c, game, now = 0) {
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#101830'); bg.addColorStop(1, '#1a2447');
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  if (game.mode === 'menu' || !game.scene) {
    drawMenu(c, game, now);
    return;
  }
  drawHud(c, game);
  drawPicture(c, game, 0, game.scene.objects, false);
  drawPicture(c, game, 1, game.right, true);
  drawMarkers(c, game, now);
  // keyboard crosshair
  if (game.cursorVisible && game.mode === 'playing') {
    const { px, py } = panelPoint(game.cursor.panel, game.cursor.x, game.cursor.y);
    c.strokeStyle = '#ffffff'; c.lineWidth = 2.5;
    c.beginPath(); c.arc(px, py, 20, 0, Math.PI * 2); c.stroke();
    c.beginPath();
    c.moveTo(px - 28, py); c.lineTo(px - 8, py);
    c.moveTo(px + 8, py); c.lineTo(px + 28, py);
    c.moveTo(px, py - 28); c.lineTo(px, py - 8);
    c.moveTo(px, py + 8); c.lineTo(px, py + 28);
    c.stroke();
  }
  drawOverlay(c, game);
  drawButtons(c, game);
}
