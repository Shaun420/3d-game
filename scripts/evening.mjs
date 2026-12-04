import { chromium } from 'playwright';
import { mkdirSync } from 'fs';
mkdirSync('scripts/shots', { recursive: true });
const browser = await chromium.launch({ args: ['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const logs = [];
page.on('pageerror', e => logs.push('[PAGEERROR] ' + String(e).slice(0, 400)));
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') logs.push('[' + m.type() + '] ' + m.text().slice(0, 200)); });
await page.goto('http://127.0.0.1:8099/index.html', { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__AETHERIA__?.stats().goReady, null, { timeout: 40000 });
await page.evaluate(() => {
  window.__AETHERIA__.setSettings({ preset: 'MEDIUM', renderScale: 0.6, shadowMapSize: 1024, shadowsEnabled: true, bloomEnabled: true, bloomStrength: 0.45, godRaysEnabled: true, foliageDensity: 0.8, fogDensity: 0.0018, autoTimeCycle: false, timeOfDay: 18.15 });
  window.__AETHERIA__.setMode('free-fly');
  const r = window.__AETHERIA__.refs;
  r.playerPos.set(-4, 12, 40);
  r.pitch = -0.22; r.yaw = Math.atan2(22, -25);
});
await page.waitForTimeout(9000);
await page.screenshot({ path: 'scripts/shots/evening_lake.png', timeout: 120000 });
console.log('shot evening_lake');

await page.evaluate(() => {
  window.__AETHERIA__.setSettings({ timeOfDay: 17.35 });
  const r = window.__AETHERIA__.refs;
  r.playerPos.set(-22, 11, 6); r.pitch = -0.16; r.yaw = Math.PI;
});
await page.waitForTimeout(6000);
await page.screenshot({ path: 'scripts/shots/evening_sanctuary.png', timeout: 120000 });
console.log('shot evening_sanctuary');

// open the system panel
await page.getByText('SYSTEM', { exact: false }).first().click();
await page.waitForTimeout(1500);
await page.screenshot({ path: 'scripts/shots/system_panel.png', timeout: 120000 });
console.log('shot system_panel');
console.log('LOGS:'); logs.slice(0, 12).forEach(l => console.log('  ', l));
await browser.close();
