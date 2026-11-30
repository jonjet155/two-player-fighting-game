// EMBERCLASH metode-baru push — re-shoot the 4 screenshots (?shot=1..4)
// after the campaign / frame-data / telemetry / replay-inset pass.
// Serves game/ on localhost:8080 (serve.ts), waits for __shotReady, saves
// JPEGs (1280x720) straight into screenshots/.
import { createRequire } from 'node:module';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const require = createRequire('/home/hatch/workspace/tools/playwright/package.json');
const { chromium } = require('playwright');

const REPO = '/home/hatch/workspace/makefun/two-player-fighting-game';
const OUT = join(REPO, 'screenshots');
const shots = JSON.parse(readFileSync(join(REPO, 'shots.json'), 'utf8'));

const browser = await chromium.launch({
  executablePath: '/home/hatch/workspace/tools/playwright/chrome-linux64/chrome',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
});
for (const { name, query } of shots) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  page.on('requestfailed', (r) => errors.push('REQFAIL: ' + r.url()));
  await page.goto(`http://localhost:8080/${query}`, { waitUntil: 'domcontentloaded' });
  try {
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 90000 });
    console.log(`${name} (${query}): READY`);
  } catch {
    console.log(`${name} (${query}): TIMEOUT waiting for __shotReady (ready=${await page.evaluate(() => window.__shotReady)})`);
  }
  const path = join(OUT, name);
  await page.screenshot({ path, type: 'jpeg', quality: 80 });
  const bytes = statSync(path).size;
  console.log(`${name}: ${bytes} bytes${bytes > 262144 ? ' OVER 256KiB!' : ''} errors=${errors.length}`, errors.slice(0, 5));
  await page.close();
}
await browser.close();
console.log('done:', OUT);
