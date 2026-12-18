import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeLanguage, translate, formatCopy } from '../src/localization.js';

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

import { missionCopy } from '../src/localization.js';

test('localizes daily and weekly mission objectives', () => {
  assert.equal(missionCopy('pl', 'distance', 450), 'Przebiegnij 450 m podczas jednego biegu');
  assert.equal(missionCopy('en', 'wild', 3), 'Befriend 3 wild Puffles');
  assert.equal(missionCopy('pl', 'gates', 8, true), 'Pokonaj 8 portali biomów');
  assert.equal(missionCopy('en', 'pickups', 250, true), 'Gather 250 stars and crystals');
});

test('localizes mission reward and completion copy', () => {
  assert.equal(translate('pl', 'rewardCrystals'), 'kryształy');
  assert.equal(translate('pl', 'missionClaimed'), 'ODEBRANO');
  assert.equal(translate('en', 'missionWon').replace('{name}', 'Star Puffle'), 'WON Star Puffle');
});

test('localizes main navigation, profile and leaderboard copy', () => {
  assert.equal(translate('pl', 'tabProfile'), 'Profil gracza');
  assert.equal(translate('pl', 'tabLeaderboard'), 'Ranking');
  assert.equal(translate('pl', 'profileHighest'), 'Najwyższy wynik');
  assert.equal(translate('pl', 'lbEmpty'), 'Brak zapisanych biegów. Zagraj, aby zdobyć miejsce w rankingu!');
  assert.equal(translate('en', 'achLocked'), 'Locked');
});


test('localizes gameplay HUD, pause, results and power-up labels', () => {
  assert.equal(translate('pl', 'hudPaused'), 'Pauza');
  assert.equal(translate('pl', 'resultOver'), 'KONIEC GRY');
  assert.equal(translate('pl', 'powerSonic'), 'Sonic');
});


test('formats every named placeholder without altering missing placeholders', async () => {
  const { formatCopy } = await import('../src/localization.js');
  assert.equal(formatCopy('pl', 'missionWon', { name: 'Gwiezdny Puffle' }), 'ZDOBYTO: Gwiezdny Puffle');
  assert.equal(formatCopy('en', 'missionWon', {}), 'WON {name}');
  assert.equal(formatCopy('en', 'missionWon', { name: 'Puffle', extra: 'ignored' }), 'WON Puffle');
});

import { runtimeCopy } from '../src/localization.js';

test('localizes common in-run events and power feedback in Polish', () => {
  assert.equal(runtimeCopy('pl', 'FINISH LINE · RUN COMPLETE'), 'META · BIEG UKOŃCZONY');
  assert.equal(runtimeCopy('pl', 'SPLIT PATH · ROTATOR WILL LIFT YOU'), 'ROZWIDLENIE · OBROTOWA PLATFORMA CIĘ UNIESIE');
  assert.equal(runtimeCopy('pl', 'POLLEN BURST · LOOT BLOOMS TO YOU'), 'PYŁKOWY WYBUCH · ŁUPY LECĄ DO CIEBIE');
  assert.equal(runtimeCopy('pl', 'MISSION · DAILY'), 'MISJA · DAILY');
  assert.equal(runtimeCopy('en', 'FINISH LINE · RUN COMPLETE'), 'FINISH LINE · RUN COMPLETE');
});

test('localizes egg readiness and inherited genome trait labels', () => {
  assert.equal(translate('en', 'eggReadyCount'), 'Eggs ready: {n}');
  assert.equal(translate('pl', 'eggReadyCount'), 'Gotowe jajka: {n}');
  assert.equal(translate('pl', 'eggTraitShell'), 'Skorupka');
  assert.equal(translate('pl', 'eggTraitCore'), 'Rdzeń');
  assert.equal(translate('pl', 'eggTraitRoll'), 'Turlanie');
  assert.equal(translate('pl', 'eggTraitPigment'), 'Pigment');
  assert.equal(translate('pl', 'eggTraitMutation'), 'Mutacja');
  assert.equal(translate('pl', 'eggTraitUnknown'), 'Nieznane');
});

test('formats the localized egg-ready count in both languages', () => {
  assert.equal(formatCopy('en', 'eggReadyCount', { n: 2 }), 'Eggs ready: 2');
  assert.equal(formatCopy('pl', 'eggReadyCount', { n: 2 }), 'Gotowe jajka: 2');
});
