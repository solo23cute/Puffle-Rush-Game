import test from 'node:test';
import assert from 'node:assert/strict';
import { graphicsPixelRatioCap } from '../src/graphics-budget.js';

test('keeps existing pixel-ratio limits on capable and unknown devices', () => {
  assert.equal(graphicsPixelRatioCap({ isMobile: true, deviceMemory: 8, hardwareConcurrency: 8 }), 1.5);
  assert.equal(graphicsPixelRatioCap({ isMobile: false, deviceMemory: 16, hardwareConcurrency: 12 }), 2);
  assert.equal(graphicsPixelRatioCap({ isMobile: true }), 1.5);
  assert.equal(graphicsPixelRatioCap({ isMobile: false }), 2);
});

test('reduces GPU pixel workload on lower-resource phones', () => {
  assert.equal(graphicsPixelRatioCap({ isMobile: true, deviceMemory: 3, hardwareConcurrency: 8 }), 1.15);
  assert.equal(graphicsPixelRatioCap({ isMobile: true, deviceMemory: 8, hardwareConcurrency: 4 }), 1.15);
  assert.equal(graphicsPixelRatioCap({ isMobile: true, deviceMemory: 2, hardwareConcurrency: 8 }), 0.9);
  assert.equal(graphicsPixelRatioCap({ isMobile: true, deviceMemory: 8, hardwareConcurrency: 2 }), 0.9);
});

test('does not raise desktop quality limits for constrained hardware', () => {
  assert.equal(graphicsPixelRatioCap({ isMobile: false, deviceMemory: 3, hardwareConcurrency: 4 }), 1.5);
  assert.equal(graphicsPixelRatioCap({ isMobile: false, deviceMemory: 2, hardwareConcurrency: 2 }), 0.9);
});
