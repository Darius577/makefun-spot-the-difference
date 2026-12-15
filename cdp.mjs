// Minimal Chrome DevTools driver for screenshots and the headless
// playthrough. On this VM the system Chromium refuses headless
// startup, so the Chrome-for-Testing build under ~/workspace/.tmp
// is preferred; CHROME overrides.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

const CANDIDATES = [
  process.env.CHROME,
  join(homedir(), 'workspace/.tmp/chrome-test/chrome-linux64/chrome'),
  '/opt/meta-chromium/chrome',
].filter(Boolean);
export const CHROME = CANDIDATES.find(p => existsSync(p));

export async function launchChrome({ width = 1280, height = 800 } = {}) {
  if (!CHROME) throw new Error('no Chrome binary found');
  const port = 9400 + Math.floor(Math.random() * 400);
  const profile = mkdtempSync(join(tmpdir(), 'twinlight-chrome-'));
  const proc = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
    '--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required',
    `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
    `--window-size=${width},${height}`, 'about:blank',
  ], { stdio: 'ignore' });

  let target = null;
  for (let i = 0; i < 80 && !target; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      target = list.find(t => t.type === 'page');
    } catch { /* endpoint not up yet */ }
    if (!target) await new Promise(r => setTimeout(r, 250));
  }
  if (!target) { proc.kill(); throw new Error('Chrome DevTools endpoint never came up'); }

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let seq = 0;
  const pending = new Map();
  const errors = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
    if (m.method === 'Runtime.exceptionThrown') {
      errors.push(m.params.exceptionDetails?.exception?.description || 'exception');
    } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      errors.push(m.params.args?.map(a => a.value ?? a.description ?? '').join(' '));
    } else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') {
      errors.push(m.params.entry.text);
    }
  };
  const send = (method, params = {}) => new Promise(res => {
    const id = ++seq;
    pending.set(id, res);
    ws.send(JSON.stringify({ id, method, params }));
  });
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride',
    { width, height, deviceScaleFactor: 1, mobile: false });

  async function evaluate(expression) {
    const r = await send('Runtime.evaluate',
      { expression, returnByValue: true, awaitPromise: true });
    if (r.result?.exceptionDetails) {
      throw new Error('evaluate failed: ' +
        (r.result.exceptionDetails.exception?.description || expression));
    }
    return r.result?.result?.value;
  }
  async function waitFor(expression, timeoutMs = 10000) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      if (await evaluate(`!!(${expression})`)) return;
      await new Promise(r => setTimeout(r, 120));
    }
    throw new Error('timeout waiting for: ' + expression);
  }
  return {
    send, evaluate, waitFor, errors,
    async navigate(url) { await send('Page.navigate', { url }); },
    async click(x, y) {
      await send('Input.dispatchMouseEvent',
        { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
      await send('Input.dispatchMouseEvent',
        { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    },
    async key(key, code = key) {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code });
    },
    async screenshotJpeg(maxBytes = 262144) {
      for (let quality = 88; quality >= 40; quality -= 8) {
        const r = await send('Page.captureScreenshot',
          { format: 'jpeg', quality, captureBeyondViewport: false });
        const buf = Buffer.from(r.result.data, 'base64');
        if (buf.length <= maxBytes) return { buf, quality };
      }
      throw new Error(`screenshot over ${maxBytes} bytes even at low quality`);
    },
    close() { try { ws.close(); } catch { /* already gone */ } proc.kill(); },
  };
}

export function jpegSize(buf) {
  let i = 2;
  while (i < buf.length - 9) {
    if (buf[i] !== 0xff) { i++; continue; }
    const marker = buf[i + 1];
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    }
    i += 2 + buf.readUInt16BE(i + 2);
  }
  return null;
}
