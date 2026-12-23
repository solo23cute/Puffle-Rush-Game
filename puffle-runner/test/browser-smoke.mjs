import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';

const server = spawn('npm', ['run', 'dev', '--', '--host', '127.0.0.1'], {
  stdio: ['ignore', 'pipe', 'pipe'],
  shell: process.platform === 'win32',
});
let serverOutput = '';
server.stdout.on('data', (chunk) => { serverOutput += chunk.toString(); });
server.stderr.on('data', (chunk) => { serverOutput += chunk.toString(); });

let browser;
try {
  const base = 'http://127.0.0.1:3000/';
  let ready = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      const response = await fetch(base);
      if (response.ok) { ready = true; break; }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  if (!ready) throw new Error('Vite did not become ready. ' + serverOutput);

  browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-webgl'],
  });
  const page = await browser.newPage({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 1 });
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto(base, { waitUntil: 'networkidle', timeout: 90000 });
  await page.locator('#title').waitFor({ state: 'visible', timeout: 30000 });
  await page.locator('#title .tt-frame').waitFor({ state: 'visible' });
  await page.waitForFunction(() => window.__sprite?.game?.state === 'title', null, { timeout: 15000 });

  const title = await page.evaluate(() => {
    const visible = (selector) => {
      const el = document.querySelector(selector);
      if (!el) return false;
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return rect.width > 0 && rect.height > 0 && style.display !== 'none' &&
        style.visibility !== 'hidden' && Number(style.opacity) > 0;
    };
    const title = document.querySelector('#title');
    return {
      titleBackground: getComputedStyle(title).backgroundImage,
      brandVisible: visible('#title .brand'),
      startVisible: visible('#btnPlay'),
      characterPlateVisible: visible('#charPlate'),
      characterContent: document.querySelector('#titleAvatar')?.childElementCount || 0,
      canvasWidth: document.querySelector('#scene')?.width || 0,
      canvasHeight: document.querySelector('#scene')?.height || 0,
    };
  });

  if (/title-art\.jpg/i.test(title.titleBackground)) throw new Error('Title is still using the flattened title-art image.');
  if (!title.brandVisible) throw new Error('Live Puffle Rush branding is not visible.');
  if (!title.startVisible) throw new Error('Start Game button is not visible/clickable.');
  if (!title.characterPlateVisible || title.characterContent < 1) throw new Error('The title character preview is missing.');
  if (title.canvasWidth < 100 || title.canvasHeight < 100) throw new Error('Three.js scene canvas did not size correctly.');

  await mkdir('test-results', { recursive: true });
  await page.screenshot({ path: 'test-results/puffle-title.png', fullPage: true });

  await page.locator('#title [data-panel="characters"]').first().click();
  await page.locator('#panel').waitFor({ state: 'visible', timeout: 10000 });
  await page.locator('#panelClose').click();
  await page.locator('#panel').waitFor({ state: 'hidden', timeout: 10000 });

  await page.locator('#btnPlay').click();
  await page.waitForFunction(() => window.__sprite?.game?.state === 'playing', null, { timeout: 20000 });
  await page.locator('#hud').waitFor({ state: 'visible', timeout: 10000 });
  await page.locator('#btnJump').waitFor({ state: 'visible', timeout: 10000 });
  await page.locator('#btnSlide').waitFor({ state: 'visible', timeout: 10000 });
  await page.screenshot({ path: 'test-results/puffle-gameplay.png', fullPage: true });

  if (pageErrors.length) throw new Error('Browser runtime errors: ' + pageErrors.join(' | '));
  console.log(JSON.stringify({ result: 'PASS', title, gameState: 'playing', menuOpenClose: 'PASS', jumpAndSlideVisible: 'PASS', pageErrors }, null, 2));
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  server.kill('SIGTERM');
}
