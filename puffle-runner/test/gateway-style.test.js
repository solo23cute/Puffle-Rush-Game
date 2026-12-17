import test from 'node:test';
import assert from 'node:assert/strict';
import { gatewayStyleForBiome } from '../src/gateway-style.js';

test('scenic gateways inherit a recognizable world family', () => {
  assert.equal(gatewayStyleForBiome('prismhollow'), 'crystal');
  assert.equal(gatewayStyleForBiome('starglitter'), 'galaxy');
  assert.equal(gatewayStyleForBiome('lagoonlace'), 'ocean');
  assert.equal(gatewayStyleForBiome('fernforest'), 'forest');
  assert.equal(gatewayStyleForBiome('sugarrush'), 'candy');
  assert.equal(gatewayStyleForBiome('pastelcloudway'), 'cloud');
});

test('gateway style matching is case-insensitive and stable for unknown worlds', () => {
  assert.equal(gatewayStyleForBiome('PRISMHOLLOW'), 'crystal');
  assert.equal(gatewayStyleForBiome('storybook'), 'cloud');
});
