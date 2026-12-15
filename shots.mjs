// The four submission screenshots, 1280x800 JPEG, each <= 256 KiB,
// rendered by the game's own code in headless Chrome via ?shot=.
//   node shots.mjs
// 1-cover is the contract shot: two near-identical pictures, gold
// markers on three found lies, six still unfound, "6 LEFT" counter.
import { mkdirSync, writeFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchChrome, jpegSize } from './cdp.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const gameUrl = pathToFileURL(join(here, 'game', 'index.html')).href;
const outDir = resolve(join(here, 'screenshots'));
mkdirSync(outDir, { recursive: true });

const SCENES = [
  ['1-cover.jpg', 'cover'],
  ['2-deep-dusk.jpg', 'deep'],
  ['3-firefly-hint.jpg', 'hint'],
  ['4-every-lie-found.jpg', 'clear'],
];

const page = await launchChrome();
let failed = 0;
try {
  for (const [file, scene] of SCENES) {
    await page.navigate(`${gameUrl}?shot=${scene}`);
    await page.waitFor(`location.search.includes('shot=${scene}') && window.__shotReady === true`);
    await new Promise(r => setTimeout(r, 450)); // let the firefly/markers settle
    const { buf, quality } = await page.screenshotJpeg(262144);
    const dim = jpegSize(buf);
    const path = join(outDir, file);
    writeFileSync(path, buf);
    const size = statSync(path).size;
    const ok = dim && dim.width === 1280 && dim.height === 800 && size <= 262144;
    if (!ok) failed++;
    console.log(`${ok ? 'OK ' : 'BAD'} ${file}  ${dim?.width}x${dim?.height}  ` +
      `${(size / 1024).toFixed(1)} KiB (jpeg q${quality})`);
  }
  if (page.errors.length) {
    console.log('page errors:', page.errors);
    failed++;
  }
} finally {
  page.close();
}
process.exit(failed ? 1 : 0);
