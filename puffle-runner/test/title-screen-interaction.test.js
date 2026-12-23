import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const ui = readFileSync(new URL('../src/ui.js', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

test('portrait title screen restores visible artwork-backed controls', () => {
  const portrait = css.slice(css.lastIndexOf('/* ── Portrait title screen'));
  assert.match(portrait, /@media\s*\(orientation:\s*portrait\)/);
  assert.match(portrait, /#title \.tt-frame \*\s*\{[^}]*opacity:\s*1\s*!important/s);
  assert.match(portrait, /#title \.tt-frame button\s*\{[^}]*pointer-events:\s*auto/s);
  assert.match(portrait, /#title \.title-panels\s*\{[^}]*grid-template-columns/s);
  assert.match(portrait, /#title \.menu-row\s*\{[^}]*display:\s*grid/s);
});

test('start and stage selection remain real semantic buttons', () => {
  assert.match(html, /<button[^>]*id="btnPlay"/);
  assert.match(html, /<div class="stage-strip" id="stageStrip"/);
  assert.match(ui, /this\.el\.btnPlay\.onclick\s*=\s*\(\)\s*=>\s*this\.handlers\.play\?\.\(\)/);
  assert.match(ui, /strip\.onclick\s*=\s*\(e\)\s*=>/);
  assert.match(ui, /card && pick\) pick\(Number\(card\.dataset\.stage\)\)/);
});


test('all twelve stage cards use their matching authored level artwork', () => {
  assert.match(ui, /const stageArt = \(number\) => number === 5/);
  assert.match(ui, /'\/assets\/levels\/candy-rainbow-road\.png'/);
  assert.match(ui, /\/assets\/ui\/stage-\$\{number\}\.\$\{number >= 11 \? 'jpg' : 'png'\}/);
  assert.match(ui, /<img class="stage-art" src="\$\{stageArt\(s\.n\)\}" alt="\$\{s\.name\} level artwork"/);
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

test('portrait title screen displays the supplied artwork at its native aspect ratio', () => {
  const artworkLayout = css.slice(css.lastIndexOf('/* ── Android title screen: use the supplied painted screen as the real UI ──'));
  assert.match(artworkLayout, /background:\s*#bfe6ff\s+url\(['"]\/assets\/ui\/title-art\.jpg['"]\)\s+center\s*\/\s*100%\s+100%\s+no-repeat/);
  assert.match(artworkLayout, /aspect-ratio:\s*1189\s*\/\s*832/);
  assert.match(artworkLayout, /width:\s*min\(100vw,\s*calc\(100vh\s*\*\s*1189\s*\/\s*832\)\)/);
});

test('transparent hitboxes stay aligned to the painted Start and menu buttons', () => {
  const artworkLayout = css.slice(css.lastIndexOf('/* ── Android title screen: use the supplied painted screen as the real UI ──'));
  assert.match(artworkLayout, /#title \.play-btn\s*\{[^}]*inset:\s*3\.3%\s+auto\s+auto\s+38\.5%[^}]*width:\s*23\.5%/s);
  assert.match(artworkLayout, /#title \.menu-row\s*\{[^}]*inset:\s*49\.7%\s+auto\s+auto\s+24%[^}]*width:\s*51%/s);
  assert.match(artworkLayout, /#title \.tt-frame button\s*\{[^}]*opacity:\s*0\s*!important[^}]*pointer-events:\s*auto\s*!important/s);
});


test('all twelve stage preview image files are present in the shipped assets', () => {
  const stageAssets = [
    'ui/stage-1.png', 'ui/stage-2.png', 'ui/stage-3.png', 'ui/stage-4.png',
    'levels/candy-rainbow-road.png', 'ui/stage-6.png', 'ui/stage-7.png',
    'ui/stage-8.png', 'ui/stage-9.png', 'ui/stage-10.png',
    'ui/stage-11.jpg', 'ui/stage-12.jpg',
  ];
  for (const asset of stageAssets) {
    assert.ok(
      existsSync(new URL(`../public/assets/${asset}`, import.meta.url)),
      `Missing stage preview asset: ${asset}`,
    );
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
    assert.ok(
      existsSync(new URL(`../public/assets/${asset}`, import.meta.url)),
      `Missing painted realm backdrop asset: ${asset}`,
    );
  }
});
