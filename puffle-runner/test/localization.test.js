import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeLanguage, translate } from '../src/localization.js';

test('supports English and Polish language preferences', () => {
  assert.equal(normalizeLanguage('pl'), 'pl');
  assert.equal(normalizeLanguage('en'), 'en');
  assert.equal(normalizeLanguage('unknown'), 'en');
});

test('returns localized settings copy with safe English fallback', () => {
  assert.equal(translate('pl', 'language'), 'Język');
  assert.equal(translate('en', 'language'), 'Language');
  assert.equal(translate('pl', 'notAKey'), 'notAKey');
});


test('localizes egg collection labels in Polish and English', () => {
  assert.equal(translate('pl', 'commonEgg'), 'Zwykłe jajko');
  assert.equal(translate('pl', 'hatchEgg'), 'WYKLuj JAJKO');
  assert.equal(translate('en', 'commonEgg'), 'Common Egg');
  assert.equal(translate('pl', 'allEggs'), 'Wszystkie 100 jajek · po jednym na krainę');
});
