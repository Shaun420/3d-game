// Headless multi-viewport verification for the responsive HUD.
//   node scripts/responsive-shots.mjs [url] [waitMs]
// Captures the same page at four viewports and writes PNGs to scripts/shots/.
import { chromium } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:8099/index.html';
const waitMs = parseInt(process.argv[3] || '9000', 10);

const VIEWPORTS = [
  { name: 'mobile-portrait', width: 390, height: 844 },
  { name: 'tablet', width: 820, height: 1180 },
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'ultrawide', width: 2560, height: 1080 },
];

const browser = await chromium.launch({
  channel: 'chromium', // new-headless mode: uses the full chrome.exe (headless shell not installed)
  args: [
    '--no-sandbox',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
  ],
});

const results = [];
for (const vp of VIEWPORTS) {
  const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  await page.goto(url, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(waitMs);

  const layout = await page.evaluate(() => {
    const doc = document.documentElement;
    const canvas = document.querySelector('canvas');
    return {
      horizontalScroll: doc.scrollWidth > doc.clientWidth + 1,
      canvasPresent: !!canvas,
      rootFontSizePx: parseFloat(getComputedStyle(document.documentElement).fontSize),
      bodyText: document.body.innerText.replace(/\s+/g, ' ').slice(0, 120),
    };
  });

  const shot = 'scripts/shots/ui-' + vp.name + '.png';
  await page.screenshot({ path: shot });
  results.push({ viewport: vp.name, ...layout, errors, shot });
  await page.close();
}

await browser.close();
for (const r of results) {
  console.log(
    r.viewport.padEnd(16),
    'scrollX:', r.horizontalScroll ? 'OVERFLOW!' : 'ok',
    '| root:', r.rootFontSizePx + 'px',
    '| canvas:', r.canvasPresent,
    '| errors:', r.errors.length,
    '->', r.shot
  );
  if (r.errors.length) console.log('   ', r.errors.slice(0, 3));
}
console.log('done');
