import test from 'node:test';
import assert from 'node:assert/strict';
import { UI_THEMES, UI_FONTS, themeFromBiome } from '../src/ui.js';

const REQUIRED_THEME_TOKENS = [
  'accent', 'hi', 'lo', 'soft',
  'ink', 'ink2', 'ink3',
  'paper', 'paper2', 'paper3',
  'line', 'line2',
];
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

test('every UI theme has a unique id and complete valid colour tokens', () => {
  assert.ok(UI_THEMES.length >= 2, 'the game should offer multiple UI themes');
  const ids = UI_THEMES.map((theme) => theme.id);
  assert.equal(new Set(ids).size, ids.length, 'theme ids must be unique');

  for (const theme of UI_THEMES) {
    assert.ok(theme.name?.trim(), `theme ${theme.id} needs a display name`);
    for (const token of REQUIRED_THEME_TOKENS) {
      assert.match(
        theme[token],
        HEX_COLOR,
        `theme ${theme.id} has an invalid or missing ${token} colour`,
      );
    }
  }
});

test('the automatic theme is present and biome palettes stay complete', () => {
  assert.ok(UI_THEMES.some((theme) => theme.id === 'auto'));
  const palette = themeFromBiome({
    crystal: '#48aadd',
    sky: '#d9f4ff',
    rockDark: '#18334a',
  });
  assert.equal(palette.id, 'auto');
  for (const token of REQUIRED_THEME_TOKENS) {
    assert.match(palette[token], HEX_COLOR, `automatic palette has invalid ${token}`);
  }
});

test('every selectable UI font has a unique id and a readable label', () => {
  assert.ok(UI_FONTS.length >= 1);
  const ids = UI_FONTS.map((font) => font.id);
  assert.equal(new Set(ids).size, ids.length, 'font ids must be unique');
  for (const font of UI_FONTS) {
    assert.ok(font.name?.trim(), `font ${font.id} needs a display name`);
    assert.ok(font.sample?.trim(), `font ${font.id} needs a sample description`);
  }
});
