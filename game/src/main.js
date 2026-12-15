// Browser shell: canvas, input, the animation loop, persistence
// of atlas progress, and the ?shot= hooks the screenshot tool
// uses. All rules live in state.js; all drawing in render.js.
import { createGame, startScene, clickAt, useHint, tick, nextSceneIndex } from './state.js';
import { draw, toPanelCoords, buttonsFor, menuCellRect, W, H } from './render.js';
import { applyShot } from './shots.js';
import * as audio from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const game = createGame();
game.cursorVisible = false;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  applyShot(game, shot);
} else {
  try {
    const saved = JSON.parse(localStorage.getItem('twinlight-progress') || 'null');
    if (saved) {
      game.cleared = new Set(saved.cleared || []);
      game.stars = saved.stars || {};
      game.totalScore = saved.totalScore || 0;
    }
  } catch { /* private mode: progress simply does not persist */ }
  const startAt = Number(params.get('scene'));
  if (Number.isInteger(startAt) && startAt >= 1 && startAt <= 60) {
    startScene(game, startAt - 1);
  }
}

function persist() {
  try {
    localStorage.setItem('twinlight-progress', JSON.stringify({
      cleared: [...game.cleared], stars: game.stars, totalScore: game.totalScore,
    }));
  } catch { /* ignore */ }
}

function announce(text) { if (status) status.textContent = text; }

function react(event) {
  if (!event) return;
  if (event.kind === 'found') {
    audio.playFound(game.streak);
    announce(`Found: ${event.diff.label}. ${game.diffs.length - game.found.size} left.`);
  } else if (event.kind === 'wrong') {
    audio.playWrong();
    announce(`Not a difference. Mirror cracks: ${game.cracks} of 3.`);
  } else if (event.kind === 'hint') {
    audio.playHint();
    announce('The firefly circles one hidden difference.');
  } else if (event.kind === 'clear') {
    audio.playClear();
    announce(`Scene clear. Score ${game.sceneScore}.`);
    persist();
  } else if (event.kind === 'shatter') {
    audio.playShatter();
    announce('The scene shattered. The red rings show what was hiding.');
  }
}

function pressButton(id) {
  audio.playClick();
  if (id === 'hint') react(useHint(game));
  else if (id === 'pause') game.mode = game.mode === 'paused' ? 'playing' : 'paused';
  else if (id === 'menu') game.mode = 'menu';
  else if (id === 'next') startScene(game, nextSceneIndex(game));
  else if (id === 'replay') startScene(game, game.sceneIndex);
}

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (W / rect.width),
    y: (event.clientY - rect.top) * (H / rect.height),
  };
}

canvas.addEventListener('pointerdown', event => {
  const { x, y } = canvasPos(event);
  for (const b of buttonsFor(game)) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      pressButton(b.id);
      return;
    }
  }
  if (game.mode === 'menu') {
    for (let i = 0; i < 60; i++) {
      const r = menuCellRect(i);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        audio.playClick();
        startScene(game, i);
        announce(`${game.scene.info.title}: find ${game.diffs.length} differences.`);
        return;
      }
    }
    return;
  }
  const hit = toPanelCoords(x, y);
  if (hit && game.mode === 'playing') {
    game.cursor = { x: hit.x, y: hit.y, panel: hit.panel };
    react(clickAt(game, hit.x, hit.y));
  }
});

window.addEventListener('keydown', event => {
  const key = event.key.toLowerCase();
  if (key === 'm') {
    game.muted = !game.muted;
    audio.setMuted(game.muted);
    announce(game.muted ? 'Sound off.' : 'Sound on.');
    return;
  }
  if (game.mode === 'menu') {
    if (key === 'enter' || key === ' ') { startScene(game, 0); event.preventDefault(); }
    return;
  }
  if (key === 'escape') { game.mode = 'menu'; return; }
  if (key === 'p') { pressButton('pause'); return; }
  if (key === 'h') { pressButton('hint'); return; }
  if ((game.mode === 'clear' || game.mode === 'shattered') &&
      (key === 'enter' || key === 'n')) {
    pressButton(game.mode === 'clear' ? 'next' : 'replay');
    return;
  }
  if (game.mode !== 'playing') return;
  const step = event.shiftKey ? 0.012 : 0.04;
  let moved = true;
  if (key === 'arrowleft') game.cursor.x = Math.max(0, game.cursor.x - step);
  else if (key === 'arrowright') game.cursor.x = Math.min(1, game.cursor.x + step);
  else if (key === 'arrowup') game.cursor.y = Math.max(0, game.cursor.y - step);
  else if (key === 'arrowdown') game.cursor.y = Math.min(1, game.cursor.y + step);
  else if (key === 'tab') game.cursor.panel = 1 - game.cursor.panel;
  else if (key === 'enter' || key === ' ') {
    react(clickAt(game, game.cursor.x, game.cursor.y));
  } else moved = false;
  if (moved) { game.cursorVisible = true; event.preventDefault(); }
});

let last = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.1, (nowMs - last) / 1000);
  last = nowMs;
  if (!shot) {
    const before = game.mode;
    tick(game, dt);
    if (before === 'playing' && game.mode === 'shattered') react(game.lastEvent);
  }
  draw(ctx, game, nowMs / 1000);
  if (shot && !window.__shotReady) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for the headless playthrough test: the same objects the
// player sees, so the test can click real lies through real rules.
window.__twinlight = { game, startScene, clickAt, useHint, tick };
