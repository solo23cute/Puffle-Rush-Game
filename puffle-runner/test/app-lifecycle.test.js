import test from 'node:test';
import assert from 'node:assert/strict';
import { pauseForBackground } from '../src/app-lifecycle.js';

test('backgrounding pauses an active run, music, and held input', () => {
  const calls = [];
  const game = {
    state: 'playing',
    togglePause() { calls.push('pause'); this.state = 'paused'; },
    setJumpHeld(value) { calls.push(['jump', value]); },
    releaseFollow() { calls.push('release-follow'); },
  };
  const audio = { pauseMusic() { calls.push('music'); } };

  assert.equal(pauseForBackground({ game, audio }), true);
  assert.equal(game.state, 'paused');
  assert.deepEqual(calls, ['pause', 'music', ['jump', false], 'release-follow']);
});

test('backgrounding does not toggle an already paused or inactive run', () => {
  let toggles = 0;
  const game = { state: 'paused', togglePause() { toggles += 1; } };
  assert.equal(pauseForBackground({ game, audio: null }), false);
  assert.equal(toggles, 0);
  assert.equal(pauseForBackground({ game: null, audio: null }), false);
});
