import { chromium } from 'playwright';
const browser = await chromium.launch({ args: ['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://127.0.0.1:8099/index.html', { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__AETHERIA__?.stats().goReady, null, { timeout: 40000 });
await page.waitForTimeout(2500);
const btn = page.locator('button', { hasText: 'SYSTEM' }).last();
await btn.click();
await page.waitForTimeout(2500);
const info = await page.evaluate(() => {
  const t = document.body.innerText;
  return {
    panelVisible: t.includes('Detected hardware') && t.includes('Live utilisation'),
    hasGpuName: t.includes('SwiftShader') || t.includes('ANGLE'),
    hasRecommendation: t.includes('Recommended tier'),
    hasAdaptive: t.includes('DYNAMIC RESOLUTION'),
  };
});
console.log('SYSTEM PANEL:', JSON.stringify(info));
await page.screenshot({ path: 'scripts/shots/system_panel.png', timeout: 120000 });
await browser.close();
