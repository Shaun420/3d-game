// Dev helper: loads the built page, forces cheap settings for software GL,
// then flies to several vantage points and screenshots each one.
//   node scripts/diagnose.mjs [baseUrl] [outdir]
import { chromium } from 'playwright';
import { mkdirSync } from 'fs';

const base = process.argv[2] || 'http://127.0.0.1:8099/index.html';
const outDir = process.argv[3] || 'scripts/shots';
mkdirSync(outDir, { recursive: true });

// [name, x, y, z, lookX, lookY, lookZ]
const SHOTS = [
  ['overview', -85, 62, 95, 0, 6, 0],
  ['sanctuary', -22, 14, 6, -22, 3.5, -18],
  ['lake', -4, 10, 40, 18, 1, 15],
  ['ruins', 26, 16, -16, 48, 7, -36],
  ['crystal', -30, 13, 26, -48, 6, 42],
  ['sky', -22, 8, -7, -10, 40, 40],
];

const browser = await chromium.launch({
  args: [
    '--no-sandbox',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
  ],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const logs = [];
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text().slice(0, 240)}`));
page.on('pageerror', (e) => logs.push(`[PAGEERROR] ${String(e).slice(0, 500)}`));

await page.goto(base, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => !!window.__AETHERIA__, null, { timeout: 30000 });
await page.waitForFunction(() => window.__AETHERIA__.stats().goReady, null, {
  timeout: 30000,
});

// Cheap settings so the software renderer can produce frames quickly.
await page.evaluate(() => {
  window.__AETHERIA__.setSettings({
    preset: 'LOW',
    renderScale: 0.55,
    shadowMapSize: 512,
    shadowsEnabled: false,
    bloomEnabled: false,
    godRaysEnabled: false,
    foliageDensity: 0.6,
    fogDensity: 0.0022,
  });
  window.__AETHERIA__.setMode('free-fly');
});
await page.waitForTimeout(9000);

for (const [name, x, y, z, lx, ly, lz] of SHOTS) {
  await page.evaluate(
    ([px, py, pz, tx, ty, tz]) => {
      const r = window.__AETHERIA__.refs;
      r.playerPos.set(px, py, pz);
      const dx = tx - px;
      const dy = ty - py;
      const dz = tz - pz;
      const len = Math.hypot(dx, dy, dz);
      r.pitch = -Math.asin(Math.max(-1, Math.min(1, dy / len)));
      r.yaw = Math.atan2(-dx, -dz);
    },
    [x, y, z, lx, ly, lz]
  );
  await page.waitForTimeout(4500);
  await page.screenshot({ path: `${outDir}/${name}.png`, timeout: 120000 });
  console.log('shot', name);
}

console.log('STATS:', JSON.stringify(await page.evaluate(() => window.__AETHERIA__.stats())));
console.log('LOGS:');
for (const l of logs.slice(0, 25)) console.log('  ', l);
await browser.close();
