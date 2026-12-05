import { chromium } from 'playwright';
import { mkdirSync } from 'fs';
mkdirSync('scripts/shots', { recursive: true });

const SHOTS = [
  { name: 'dbg_ground_1', tod: 12.0, pos: [0, 2, 0], yaw: 0, pitch: 0, desc: 'Ground level looking forward' },
  { name: 'dbg_ground_2', tod: 12.0, pos: [0, 2, -20], yaw: 0, pitch: 0, desc: 'Ground level looking -Z' },
  { name: 'dbg_ground_3', tod: 12.0, pos: [20, 2, 0], yaw: -Math.PI/2, pitch: 0, desc: 'Ground level looking +X' },
];

const browser = await chromium.launch({
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const logs = [];
page.on('pageerror', e => logs.push('[PAGEERROR] ' + String(e).slice(0, 400)));
page.on('console', m => { if (m.type() === 'error') logs.push('[ERROR] ' + m.text().slice(0, 200)); });

await page.goto('http://127.0.0.1:8099/index.html', { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__AETHERIA__?.stats().goReady, null, { timeout: 40000 });
console.log('Go kernel ready');

for (const shot of SHOTS) {
  await page.evaluate((s) => {
    window.__AETHERIA__.setSettings({
      preset: 'ULTRA', renderScale: 1.0, shadowMapSize: 2048, shadowsEnabled: true,
      bloomEnabled: true, bloomStrength: 0.5, godRaysEnabled: true, foliageDensity: 1.0,
      fogDensity: 0.0015, autoTimeCycle: false, timeOfDay: s.tod,
    });
    window.__AETHERIA__.setMode('free-fly');
    const r = window.__AETHERIA__.refs;
    r.playerPos.set(s.pos[0], s.pos[1], s.pos[2]);
    r.pitch = s.pitch;
    r.yaw = s.yaw;
  }, shot);
  await page.waitForTimeout(15000);
  await page.screenshot({ path: `scripts/shots/${shot.name}.png`, timeout: 180000 });
  console.log('shot', shot.name, '-', shot.desc);
}

console.log('LOGS:'); logs.slice(0, 12).forEach(l => console.log('  ', l));
await browser.close();
