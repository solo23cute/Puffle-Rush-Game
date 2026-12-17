import test from 'node:test';
import assert from 'node:assert/strict';
import { choosePortalAdventure } from '../src/portal-adventure.js';

test('campaign portals preserve the authored stage order', () => {
  assert.deepEqual(choosePortalAdventure(2, 8, 0.05, 0.9, 3), {
    kind: 'campaign', target: 3, bonusGems: 0, message: null,
  });
});

test('loop portals return to one of the previous two realms', () => {
  assert.equal(choosePortalAdventure(5, 12, 0.1, 0).target, 4);
  assert.equal(choosePortalAdventure(5, 12, 0.1, 0.9).target, 3);
});

test('wild portals skip ahead by two to five realms', () => {
  assert.equal(choosePortalAdventure(1, 12, 0.25, 0).target, 3);
  assert.equal(choosePortalAdventure(1, 12, 0.25, 0.99).target, 6);
});

test('rare secret portals lead to the dedicated Prism Hollow realm', () => {
  assert.deepEqual(choosePortalAdventure(4, 12, 0.35, 0.5), {
    kind: 'secret', target: 11, bonusGems: 6, message: 'SECRET PORTAL · PRISM HOLLOW AHEAD',
  });
});

test('leaving the secret realm cannot send the player straight back into it', () => {
  assert.deepEqual(choosePortalAdventure(11, 12, 0.35, 0.5), {
    kind: 'next', target: 0, bonusGems: 0, message: null,
  });
});

test('ordinary portals continue to the next realm and wrap around', () => {
  assert.equal(choosePortalAdventure(11, 12, 0.8).target, 0);
});

test('portal selection rejects invalid realms and random values', () => {
  assert.throws(() => choosePortalAdventure(-1, 12, 0.5), RangeError);
  assert.throws(() => choosePortalAdventure(0, 0, 0.5), RangeError);
  assert.throws(() => choosePortalAdventure(0, 12, 1), RangeError);
  assert.throws(() => choosePortalAdventure(0, 12, 0.5, NaN), RangeError);
  assert.throws(() => choosePortalAdventure(0, 12, 0.5, 0.5, 12), RangeError);
});
