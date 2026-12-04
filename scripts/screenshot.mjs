// Dev helper: loads the built page in headless Chromium, captures console output
// and writes a PNG so the render can be inspected without a display.
//   node scripts/screenshot.mjs <url> <outfile> <waitMs>
import { chromium } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:8099/index.html';
const out = process.argv[3] || 'scripts/shot.png';
const waitMs = parseInt(process.argv[4] || '9000', 10);

const browser = await chromium.launch({
  args: [
    '--no-sandbox',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
  ],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const logs = [];
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text().slice(0, 300)}`));
page.on('pageerror', (e) => logs.push(`[PAGEERROR] ${String(e).slice(0, 600)}`));
page.on('requestfailed', (r) =>
  logs.push(`[REQFAIL] ${r.url().slice(0, 160)} ${r.failure()?.errorText}`)
);

await page.goto(url, { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(waitMs);

const info = await page.evaluate(() => {
  const c = document.querySelector('canvas');
  let renderer = null;
  if (c) {
    const gl = c.getContext('webgl2');
    const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
    renderer = gl && dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : null;
  }
  const text = document.body.innerText.replace(/\s+/g, ' ').slice(0, 500);
  return {
    canvas: !!c,
    size: c ? [c.width, c.height] : null,
    webgl2: !!c,
    renderer,
    goReady: globalThis.goReady ?? null,
    goVersion: globalThis.goEngineInfo?.()?.goVersion ?? null,
    parity: globalThis.goWarmupHeight ?? null,
    text,
  };
});

console.log('PAGE INFO:', JSON.stringify(info, null, 1));
console.log('LOGS:');
for (const l of logs.slice(0, 40)) console.log('  ', l);

await page.screenshot({ path: out });
await browser.close();
console.log('screenshot ->', out);
