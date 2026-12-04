// Dev helper: isolates the stone grid artifact (normal map vs albedo) and
// verifies that cascade shadows actually land on the ground.
//   node scripts/probe2.mjs [baseUrl]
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

const setView = (x, y, z, tx, ty, tz) =>
  page.evaluate(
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

const mutateMaterials = (fn) => page.evaluate(fn, undefined);

const shot = async (name, wait = 4200) => {
  await page.waitForTimeout(wait);
  await page.screenshot({ path: `${outDir}/${name}.png`, timeout: 120000 });
  console.log('shot', name);
};

await page.evaluate(() => {
  window.__AETHERIA__.setSettings({
    preset: 'MEDIUM',
    renderScale: 0.7,
    shadowMapSize: 1024,
    shadowsEnabled: true,
    bloomEnabled: true,
    bloomStrength: 0.45,
    godRaysEnabled: false,
    foliageDensity: 0.8,
    fogDensity: 0.0016,
    timeOfDay: 12.5, // high sun: short, obvious shadows
  });
  window.__AETHERIA__.setMode('free-fly');
});
await page.waitForTimeout(6000);

// A. Stone close-up as-is
await setView(-16, 7.5, -8, -22, 3.6, -18);
await shot('p2_a_stone_as_is');

// B. Same view with every normal map detached
await mutateMaterials(() => {
  const scene = window.__AETHERIA__.refs.scene;
  let n = 0;
  scene.traverse((o) => {
    const m = o.material;
    if (!m) return;
    const arr = Array.isArray(m) ? m : [m];
    for (const mm of arr) {
      if (mm.normalMap) {
        mm.normalMap = null;
        mm.needsUpdate = true;
        n++;
      }
    }
  });
  window.__p2_removedNormals = n;
});
await shot('p2_b_stone_no_normals');

// C. Same view with albedo maps detached too (pure flat/vertex colour)
await mutateMaterials(() => {
  const scene = window.__AETHERIA__.refs.scene;
  let n = 0;
  scene.traverse((o) => {
    const m = o.material;
    if (!m) return;
    const arr = Array.isArray(m) ? m : [m];
    for (const mm of arr) {
      if (mm.map) {
        mm.map = null;
        mm.needsUpdate = true;
        n++;
      }
    }
  });
  window.__p2_removedMaps = n;
});

// D. Shadow check: look at the plaza from a low angle at noon
await setView(-22, 6.5, -4, -22, 3.2, -20);
await shot('p2_d_flatcolor_shadowcheck');

console.log(
  'MUTATIONS:',
  JSON.stringify(
    await page.evaluate(() => ({
      normalsRemoved: window.__p2_removedNormals ?? 0,
      mapsRemoved: window.__p2_removedMaps ?? 0,
      stats: window.__AETHERIA__.stats(),
    }))
  )
);
console.log('LOGS:');
for (const l of logs.slice(0, 20)) console.log('  ', l);
await browser.close();
