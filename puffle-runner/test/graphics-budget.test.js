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


import { graphicsFrameIntervalMs } from '../src/graphics-budget.js';

test('limits scene rendering to 30 fps on constrained phones', () => {
  assert.equal(graphicsFrameIntervalMs({ isMobile: true, deviceMemory: 3, hardwareConcurrency: 8 }), 1000 / 30);
  assert.equal(graphicsFrameIntervalMs({ isMobile: true, deviceMemory: 8, hardwareConcurrency: 4 }), 1000 / 30);
  assert.equal(graphicsFrameIntervalMs({ isMobile: true, deviceMemory: 2, hardwareConcurrency: 2 }), 1000 / 30);
});

test('keeps normal display refresh on capable phones, desktops, and unknown devices', () => {
  assert.equal(graphicsFrameIntervalMs({ isMobile: true, deviceMemory: 8, hardwareConcurrency: 8 }), 0);
  assert.equal(graphicsFrameIntervalMs({ isMobile: false, deviceMemory: 2, hardwareConcurrency: 2 }), 0);
  assert.equal(graphicsFrameIntervalMs({ isMobile: true }), 0);
});


import { graphicsParticleBudget } from '../src/graphics-budget.js';

test('uses smaller particle pools on constrained mobile devices', () => {
  assert.equal(graphicsParticleBudget({ isMobile: true, deviceMemory: 2, hardwareConcurrency: 8 }), 360);
  assert.equal(graphicsParticleBudget({ isMobile: true, deviceMemory: 8, hardwareConcurrency: 2 }), 360);
  assert.equal(graphicsParticleBudget({ isMobile: true, deviceMemory: 3, hardwareConcurrency: 8 }), 600);
  assert.equal(graphicsParticleBudget({ isMobile: true, deviceMemory: 8, hardwareConcurrency: 4 }), 600);
});

test('preserves a balanced mobile pool and full desktop pool when appropriate', () => {
  assert.equal(graphicsParticleBudget({ isMobile: true, deviceMemory: 8, hardwareConcurrency: 8 }), 900);
  assert.equal(graphicsParticleBudget({ isMobile: false, deviceMemory: 2, hardwareConcurrency: 2 }), 1200);
  assert.equal(graphicsParticleBudget({ isMobile: true }), 900);
  assert.equal(graphicsParticleBudget({ isMobile: false }), 1200);
});
