/**
 * Map the six biome set-piece identities onto the launchers already supported
 * by the runner. The descriptor supplies world-specific naming and feedback;
 * the existing launcher collision/flight system remains authoritative.
 */
import { biomeSetPieceForBiome } from './biome-set-pieces.js';

const LAUNCHERS = Object.freeze({
  forest: 'catapult',
  ocean: 'cannon',
  crystal: 'cannon',
  galaxy: 'bungee',
  candy: 'catapult',
  cloud: 'bungee',
});

export function biomeSetPieceLauncherForBiome(biomeId = '') {
  return LAUNCHERS[biomeSetPieceForBiome(biomeId).family] || 'cannon';
}
