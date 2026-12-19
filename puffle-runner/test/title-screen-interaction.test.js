import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const ui = readFileSync(new URL('../src/ui.js', import.meta.url), 'utf8');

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
