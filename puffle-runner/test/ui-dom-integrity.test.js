import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const html = read('../index.html');
const ui = read('../src/ui.js');
const main = read('../src/main.js');

const htmlIds = [...html.matchAll(/\\bid=["']([^"']+)["']/g)].map((match) => match[1]);
const htmlIdSet = new Set(htmlIds);

test('HTML contains no duplicate element IDs', () => {
  const duplicates = htmlIds.filter((id, index) => htmlIds.indexOf(id) !== index);
  assert.deepEqual([...new Set(duplicates)], [], 'Duplicate IDs make UI event binding ambiguous');
});

test('every UI constructor ID lookup exists in the shipped HTML', () => {
  const ids = [...ui.matchAll(/\\$\\('([^']+)'\\)/g)].map((match) => match[1]);
  const missing = [...new Set(ids.filter((id) => !htmlIdSet.has(id)))];
  assert.deepEqual(missing, [], 'UI constructor references missing HTML elements');
});

test('every main application ID lookup exists in the shipped HTML', () => {
  const ids = [...main.matchAll(/getElementById\\(['"]([^'"]+)['"]\\)/g)].map((match) => match[1]);
  const missing = [...new Set(ids.filter((id) => !htmlIdSet.has(id)))];
  assert.deepEqual(missing, [], 'Main application references missing HTML elements');
});

test('primary title actions are semantic buttons with stable interaction hooks', () => {
  assert.match(html, /<button[^>]*id="btnPlay"/);
  assert.match(html, /<div class="stage-strip" id="stageStrip"/);
  assert.match(ui, /this\\.el\\.btnPlay\\.onclick\\s*=\\s*\\(\\)\\s*=>\\s*this\\.handlers\\.play\\?\\.\\(\\)/);
  assert.match(ui, /strip\\.onclick\\s*=\\s*\\(e\\)\\s*=>/);
  assert.match(ui, /document\\.querySelectorAll\\('\\[data-panel\\]'\\)/);
  assert.match(ui, /btn\\.onclick\\s*=\\s*\\(\\)\\s*=>\\s*this\\.handlers\\.openPanel\\?\\.\\(btn\\.dataset\\.panel\\)/);
});
