import test from 'node:test';
import assert from 'node:assert/strict';
import { localizeStyleCopy } from '../src/style-localization.js';

test('Polish theme labels and descriptions are translated', () => {
  assert.equal(localizeStyleCopy('pl', 'theme', 'auto', 'Match Level'), 'Dopasuj do poziomu');
  assert.equal(localizeStyleCopy('pl', 'themeNote', 'ocean', 'Deep sea blues and white.'), 'Głębokie odcienie morza i biel.');
  assert.equal(localizeStyleCopy('pl', 'theme', 'unknown', 'Custom theme'), 'Custom theme');
});

test('font labels are localized without changing English', () => {
  assert.equal(localizeStyleCopy('pl', 'font', 'clean', 'Clean'), 'Czytelna');
  assert.equal(localizeStyleCopy('en', 'font', 'clean', 'Clean'), 'Clean');
});
