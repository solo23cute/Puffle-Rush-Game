/**
 * Pick the destination and reward for a realm portal.
 * Stage realms pass an explicit next-stage destination and never detour.
 */
export function choosePortalAdventure(currentRealm, realmCount, roll, variant = 0, stageNextRealm = null) {
  if (!Number.isInteger(realmCount) || realmCount < 1
    || !Number.isInteger(currentRealm) || currentRealm < 0 || currentRealm >= realmCount) {
    throw new RangeError('Portal realm must be a valid index');
  }
  for (const value of [roll, variant]) {
    if (!Number.isFinite(value) || value < 0 || value >= 1) {
      throw new RangeError('Portal rolls must be in the range [0, 1)');
    }
  }
  if (stageNextRealm !== null) {
    if (!Number.isInteger(stageNextRealm) || stageNextRealm < 0 || stageNextRealm >= realmCount) {
      throw new RangeError('Next stage realm must be a valid index');
    }
    return { kind: 'campaign', target: stageNextRealm, bonusGems: 0, message: null };
  }

  if (roll < 0.2) {
    const back = 1 + Math.floor(variant * 2);
    const target = (currentRealm - back + realmCount) % realmCount;
    return { kind: 'loop', target, bonusGems: 0, message: `LOOP PORTAL · BACK TO LEVEL ${target + 1}` };
  }
  if (roll < 0.32) {
    const jump = 2 + Math.floor(variant * 4);
    return {
      kind: 'wild',
      target: (currentRealm + jump) % realmCount,
      bonusGems: 0,
      message: 'WILD PORTAL · A DIFFERENT ROAD',
    };
  }
  if (roll < 0.4 && currentRealm !== realmCount - 1) {
    return {
      kind: 'secret',
      target: realmCount - 1,
      bonusGems: 6,
      message: 'SECRET PORTAL · PRISM HOLLOW AHEAD',
    };
  }
  return { kind: 'next', target: (currentRealm + 1) % realmCount, bonusGems: 0, message: null };
}
