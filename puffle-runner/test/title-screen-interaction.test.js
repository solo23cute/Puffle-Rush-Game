import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const ui = readFileSync(new URL('../src/ui.js', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

test('portrait title screen uses a live layout rather than flattened title artwork', () => {
  assert.doesNotMatch(css, /url\(['"]\/assets\/ui\/title-art\.jpg['"]\)/);
  assert.match(css, /@media\s*\(orientation:\s*portrait\)/);
  assert.match(css, /#title \.tt-frame,\s*#title \.tt-frame \*\s*\{[^}]*opacity:\s*1\s*!important/s);
  assert.match(css, /#title \.title-panels\s*\{[^}]*grid-template-columns/s);
  assert.match(css, /#title \.menu-row\s*\{[^}]*display:\s*grid/s);
});

test('start and stage selection remain real semantic buttons', () => {
  assert.match(html, /<button[^>]*id="btnPlay"/);
  assert.match(html, /<div class="stage-strip" id="stageStrip"/);
  assert.match(ui, /this\.el\.btnPlay\.onclick\s*=\s*\(\)\s*=>\s*this\.handlers\.play\?\.\(\)/);
  assert.match(ui, /strip\.onclick\s*=\s*\(e\)\s*=>/);
  assert.match(ui, /card && pick\) pick\(Number\(card\.dataset\.stage\)\)/);
});

test('stage cards paginate the complete stage catalogue and use valid artwork fallbacks', () => {
  assert.match(ui, /const pageCount = Math\.max\(1, Math\.ceil\(PLAN_STAGES\.length \/ 6\)\)/);
  assert.match(ui, /const stageArt = \(stage\) => stage\.artImage/);
  assert.match(ui, /'\/assets\/levels\/candy-rainbow-road\.png'/);
  assert.match(ui, /'\/assets\/levels\/lava-volcano\.png'/);
  assert.match(ui, /b\.hidden = jump > pageCount/);
  assert.match(css, /\.stage-card \.stage-art\s*\{[^}]*object-fit:\s*cover/s);
});

test('painted picture realms display their corresponding in-run artwork', () => {
  const backdrops = [
    "pearlpier: '/assets/levels/sea-shell-shores.jpg'",
    "donut: '/assets/levels/donut-factory.jpg'",
    "macaron: '/assets/levels/macaron-city.jpg'",
    "gummy: '/assets/levels/gummy-bear-forest.jpg'",
    "churro: '/assets/levels/churro-desert.jpg'",
    "pancake: '/assets/levels/breakfast-forest.jpg'",
  ];
  for (const entry of backdrops) assert.ok(main.includes(entry), `Missing painted level art: ${entry}`);
});

test('live title controls are visible and accept touch interaction', () => {
  assert.match(css, /#title \.play-btn,[\s\S]*?pointer-events:\s*auto\s*!important/);
  assert.match(css, /#title \.tt-frame button,[\s\S]*?touch-action:\s*manipulation\s*!important/);
  assert.match(css, /#title \.brand\s*\{[^}]*display:\s*flex\s*!important/s);
});

test('all twelve stage preview image files are present in the shipped assets', () => {
  const stageAssets = [
    'ui/stage-1.png', 'ui/stage-2.png', 'ui/stage-3.png', 'ui/stage-4.png',
    'levels/candy-rainbow-road.png', 'ui/stage-6.png', 'ui/stage-7.png',
    'ui/stage-8.png', 'ui/stage-9.png', 'ui/stage-10.png',
    'ui/stage-11.jpg', 'ui/stage-12.jpg',
  ];
  for (const asset of stageAssets) {
    assert.ok(existsSync(new URL(`../public/assets/${asset}`, import.meta.url)), `Missing stage preview asset: ${asset}`);
  }
});

test('every painted picture realm backdrop has a shipped image asset', () => {
  const backdropAssets = [
    'levels/sea-shell-shores.jpg',
    'levels/donut-factory.jpg',
    'levels/macaron-city.jpg',
    'levels/gummy-bear-forest.jpg',
    'levels/churro-desert.jpg',
    'levels/breakfast-forest.jpg',
    'levels/neon-arcade-taffy.jpg',
    'levels/winter-festival-frosting.jpg',
  ];
  for (const asset of backdropAssets) {
    assert.ok(existsSync(new URL(`../public/assets/${asset}`, import.meta.url)), `Missing painted realm backdrop asset: ${asset}`);
  }
});

test('start screen is visible live UI with entering puffles and 48px taps', () => {
  assert.match(css, /#title \.tt-frame button,[\s\S]*?opacity:\s*1\s*!important/);
  assert.match(css, /#title button \{[^}]*min-height:\s*48px\s*!important/s);
  assert.match(css, /@keyframes puffle-enter/);
  assert.match(css, /#title \.title-creatures \.tc \{[^}]*animation:\s*puffle-enter/s);
  assert.match(css, /--title-bg:\s*url\("\/assets\/levels\/candy-rainbow-road\.png"\)/);
});

test('LEVELS cycles the start background picture and stage cards set it', () => {
  assert.match(ui, /TITLE_LEVEL_BACKGROUNDS/);
  assert.match(ui, /cycleTitleBackground\(\)/);
  assert.match(ui, /btn\.dataset\.panel === 'realms'\) btn\.addEventListener\('click', \(\) => this\.cycleTitleBackground\(\)\)/);
  assert.match(ui, /setTitleBackground\(card\.querySelector\('\.stage-art'\)/);
});

test('Android config covers Android 9, 15 and 16', () => {
  const gradle = readFileSync(new URL('../android/variables.gradle', import.meta.url), 'utf8');
  const min = Number(gradle.match(/minSdkVersion\s*=\s*(\d+)/)[1]);
  const target = Number(gradle.match(/targetSdkVersion\s*=\s*(\d+)/)[1]);
  assert.ok(min <= 28, `minSdk ${min} must include Android 9 (API 28)`);
  assert.ok(target >= 36, `targetSdk ${target} must include Android 16 (API 36)`);
});
