import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const ui = readFileSync(new URL('../src/ui.js', import.meta.url), 'utf8');
const artworkLayout = css.slice(css.lastIndexOf('/* ── Android title screen: use the supplied painted screen as the real UI ──'));

test('portrait title screen displays the supplied artwork at its native aspect ratio', () => {
  assert.match(artworkLayout, /background:\\s*#bfe6ff\\s+url\\(['"]\\/assets\\/ui\\/title-art\\.jpg['"]\\)\\s+center\\s*\\/\\s*100%\\s+100%\\s+no-repeat/);
  assert.match(artworkLayout, /aspect-ratio:\\s*1189\\s*\\/\\s*832/);
  assert.match(artworkLayout, /width:\\s*min\\(100vw,\\s*calc\\(100vh\\s*\\*\\s*1189\\s*\\/\\s*832\\)\\)/);
});

test('transparent hitboxes stay aligned to the painted Start and menu buttons', () => {
  assert.match(artworkLayout, /#title \\.play-btn\\s*\\{[^}]*inset:\\s*3\\.3%\\s+auto\\s+auto\\s+38\\.5%[^}]*width:\\s*23\\.5%/s);
  assert.match(artworkLayout, /#title \\.menu-row\\s*\\{[^}]*inset:\\s*49\\.7%\\s+auto\\s+auto\\s+24%[^}]*width:\\s*51%/s);
  assert.match(artworkLayout, /#title \\.tt-frame button\\s*\\{[^}]*opacity:\\s*0\\s*!important[^}]*pointer-events:\\s*auto\\s*!important/s);
});

test('start and stage selection remain real semantic buttons', () => {
  assert.match(html, /<button[^>]*id="btnPlay"/);
  assert.match(html, /<div class="stage-strip" id="stageStrip"/);
  assert.match(ui, /this\\.el\\.btnPlay\\.onclick\\s*=\\s*\\(\\)\\s*=>\\s*this\\.handlers\\.play\\?\\.\\(\\)/);
  assert.match(ui, /strip\\.onclick\\s*=\\s*\\(e\\)\\s*=>/);
  assert.match(ui, /card && pick\\) pick\\(Number\\(card\\.dataset\\.stage\\)\\)/);
});
