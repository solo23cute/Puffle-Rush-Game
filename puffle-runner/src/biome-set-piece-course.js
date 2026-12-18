/**
 * Map biome signature set pieces onto the launchers already supported by the
 * runner. Existing launcher collision and flight physics remain authoritative.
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

const LANE_PATTERNS = Object.freeze({
  forest: [-1, 0, 1],
  ocean: [0, 1, -1],
  crystal: [1, -1, 0],
  galaxy: [-1, 1, 0],
  candy: [0, -1, 1],
  cloud: [1, 0, -1],
});

export function biomeSetPieceLauncherForBiome(biomeId = '') {
  return LAUNCHERS[biomeSetPieceForBiome(biomeId).family] || 'cannon';
}

/**
 * Cycle signature launchers through the three central lanes. The sequence is
 * deterministic per biome, stays within the playable center lanes on wider
 * tracks, and leaves the other lanes available for alternate routes.
 */
export function biomeSetPieceLaneForBiome(biomeId = '', sequenceIndex = 0, laneCount = 3) {
  const family = biomeSetPieceForBiome(biomeId).family;
  const pattern = LANE_PATTERNS[family] || LANE_PATTERNS.cloud;
  const index = Number.isFinite(sequenceIndex) ? Math.max(0, Math.floor(sequenceIndex)) : 0;
  const lanes = Number.isFinite(laneCount) ? Math.max(3, Math.floor(laneCount)) : 3;
  const centerLimit = Math.floor((lanes - 1) / 2);
  return Math.max(-centerLimit, Math.min(centerLimit, pattern[index % pattern.length]));
}
