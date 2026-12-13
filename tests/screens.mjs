// Screenshots of the sample apartment with the Realistisch plugin, for CI and releases (npm run screens).
// Fails when the page throws an error, so a broken build never ships with nice-looking screenshots.
// Needs dist-plugins/realistisch.hpplugin (npm run plugins) and a Chromium (npx playwright install chromium).
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs';

const out = 'screenshots';
mkdirSync(out, { recursive: true });
const server = await createServer({ server: { port: 5299, strictPort: true }, logLevel: 'error' });
await server.listen();
const url = 'http://localhost:5299/';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, locale: 'nl-NL' });
  page.on('pageerror', e => errors.push(String(e)));
  page.setDefaultTimeout(180000); // CI machines render 3D in software: slow
  await page.goto(url); await page.waitForTimeout(3000);
  await page.goto(url); await page.waitForTimeout(1500); // second load: Vite has finished optimising dependencies
  const plugin = readFileSync('dist-plugins/realistisch.hpplugin').toString('base64');
  await page.evaluate(async b64 => {
    const { installPlugin } = await import('/src/plugins.js');
    await installPlugin(Uint8Array.from(atob(b64), c => c.charCodeAt(0)));
  }, plugin);
  await page.reload(); await page.waitForTimeout(2000);
  await page.click('#new'); await page.check('input[value=sample]'); await page.click('.mfoot button.primary');
  await page.waitForTimeout(8000); // models load in the background
  // page screenshot of the view's area: an element screenshot waits for a 'stable' frame, which never comes while the 3D view keeps rendering on a slow machine
  const shot = async name => {
    await page.waitForTimeout(3000);
    const clip = await page.locator('#view').boundingBox();
    await page.screenshot({ path: `${out}/${name}.png`, clip, animations: 'disabled' }); console.log(`${out}/${name}.png`);
  };
  await shot('1-3d');
  await page.click('#vtop'); await shot('2-bovenaf');
  await page.click('#vwalk'); await page.waitForTimeout(800);
  const look = (x, y, z, yaw, pitch) => page.evaluate(([x, y, z, yaw, pitch]) => {
    document.querySelector('#walkstart').style.display = 'none';
    const c = window.__editor.debug.walker.cam; c.position.set(x, y, z); c.rotation.set(pitch, yaw, 0, 'YXZ');
  }, [x, y, z, yaw, pitch]);
  await look(1.2, 1.5, 0.6, -2.2, -0.35); await shot('3-woonkamer');
  await look(2.7, 1.5, 4.0, 1.57, -0.45); await shot('4-eettafel');
  await look(4.3, 1.5, 14.2, 1.57, -0.25); await shot('5-studio');
} finally {
  await browser.close(); await server.close();
}
if (errors.length) { console.error('Errors on the page:\n' + errors.join('\n')); process.exit(1); }
