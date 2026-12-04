// Dev helper: targeted A/B probes — hides individual systems to isolate what
// is producing artifacts, and checks that shadows/lighting behave.
//   node scripts/probe.mjs [baseUrl]
import { chromium } from 'playwright';
import { mkdirSync } from 'fs';

const base = process.argv[2] || 'http://127.0.0.1:8099/index.html';
const outDir = 'scripts/shots';
mkdirSync(outDir, { recursive: true });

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
await page.waitForFunction(() => window.__AETHERIA__?.stats().goReady, null, {
  timeout: 40000,
});

const setView = async (x, y, z, tx, ty, tz) => {
  await page.evaluate(
    ([px, py, pz, ax, ay, az]) => {
      const r = window.__AETHERIA__.refs;
      r.playerPos.set(px, py, pz);
      const dx = ax - px;
      const dy = ay - py;
      const dz = az - pz;
      const len = Math.hypot(dx, dy, dz);
      r.pitch = -Math.asin(Math.max(-1, Math.min(1, dy / len)));
      r.yaw = Math.atan2(-dx, -dz);
    },
    [x, y, z, tx, ty, tz]
  );
};

const configure = async (partial) => {
  await page.evaluate((s) => window.__AETHERIA__.setSettings(s), partial);
};

const toggle = async (name, visible) => {
  await page.evaluate(
    ([n, v]) => {
      const r = window.__AETHERIA__.refs;
      if (n === 'water' && r.waterMesh) r.waterMesh.visible = v;
      if (n === 'fireflies' && r.worldHandles) r.worldHandles.fireflies.visible = v;
      if (n === 'foliage' && r.worldHandles) r.worldHandles.foliageGroup.visible = v;
    },
    [name, visible]
  );
};

const shot = async (name, wait = 4000) => {
  await page.waitForTimeout(wait);
  await page.screenshot({ path: `${outDir}/${name}.png`, timeout: 120000 });
  console.log('shot', name);
};

// Cheap-ish but with shadows so cascade behaviour is visible.
await configure({
  preset: 'MEDIUM',
  renderScale: 0.6,
  shadowMapSize: 1024,
  shadowsEnabled: true,
  bloomEnabled: true,
  bloomStrength: 0.5,
  godRaysEnabled: true,
  foliageDensity: 0.8,
  fogDensity: 0.0018,
  timeOfDay: 16.35,
});
await page.evaluate(() => window.__AETHERIA__.setMode('free-fly'));
await page.waitForTimeout(6000);

// 1. Ruins close-up, water hidden (is the speckle the water plane?)
await toggle('water', false);
await setView(38, 11, -26, 48, 7, -36);
await shot('probe_ruins_nowater');

// 2. Same view with fireflies hidden too
await toggle('fireflies', false);
await shot('probe_ruins_nofx');

// 3. Lake view with fireflies hidden (water still off) — is the speckle terrain?
await setView(-4, 10, 40, 18, 1, 15);
await shot('probe_lake_nofx_nowater');

// 4. Lake with water back on
await toggle('water', true);
await shot('probe_lake_water_on');

// 5. Sanctuary with everything on and shadows enabled
await setView(-22, 12, 8, -22, 3.5, -18);
await shot('probe_sanctuary_full');

console.log('STATS:', JSON.stringify(await page.evaluate(() => window.__AETHERIA__.stats())));
console.log('LOGS:');
for (const l of logs.slice(0, 25)) console.log('  ', l);
await browser.close();
