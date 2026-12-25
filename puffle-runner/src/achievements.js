/** Achievement definitions for Puffle Rush. Each achievement has 5 tiers. */

export const ACHIEVEMENTS = [
  {
    id: 'highscore',
    name: 'High Score',
    icon: '🏆',
    tiers: [
      { target: 500, label: 'Beginner Roller' },
      { target: 1500, label: 'Rookie Roller' },
      { target: 3000, label: 'Skilled Roller' },
      { target: 6000, label: 'Super Roller' },
      { target: 10000, label: 'Rolling Champion' },
    ],
  },
  {
    id: 'puffles',
    name: 'Puffles Owned',
    icon: '🐾',
    tiers: [
      { target: 5, label: 'Collector' },
      { target: 15, label: 'Enthusiast' },
      { target: 30, label: 'Hoarder' },
      { target: 60, label: 'Master Collector' },
      { target: 100, label: 'Puffle Whisperer' },
    ],
  },
  {
    id: 'variants',
    name: 'Variants Owned',
    icon: '✨',
    tiers: [
      { target: 3, label: 'Shiny Spotter' },
      { target: 10, label: 'Variant Hunter' },
      { target: 25, label: 'Rainbow Chaser' },
      { target: 50, label: 'Prism Master' },
      { target: 100, label: 'Variant Legend' },
    ],
  },
  {
    id: 'specials',
    name: 'Special Variants Owned',
    icon: '🌟',
    tiers: [
      { target: 1, label: 'Special Seeker' },
      { target: 3, label: 'Rare Finder' },
      { target: 6, label: 'Elite Collector' },
      { target: 10, label: 'Mythic Hunter' },
      { target: 15, label: 'Special Master' },
    ],
  },
  {
    id: 'coins',
    name: 'Coins Collected',
    icon: '🪙',
    tiers: [
      { target: 1000, label: 'Penny Pincher' },
      { target: 5000, label: 'Coin Collector' },
      { target: 15000, label: 'Treasure Hunter' },
      { target: 50000, label: 'Wealthy Roller' },
      { target: 100000, label: 'Coin Master' },
    ],
  },
  {
    id: 'days',
    name: 'Days Played',
    icon: '📅',
    tiers: [
      { target: 3, label: 'Newcomer' },
      { target: 7, label: 'Regular' },
      { target: 14, label: 'Dedicated' },
      { target: 30, label: 'Veteran' },
      { target: 60, label: 'Legend' },
    ],
  },
];

/** Get the current tier index (0-4) for an achievement based on progress. */
export function achievementTier(ach, progress) {
  if (!ach) return -1;
  let tier = -1;
  for (let i = 0; i < ach.tiers.length; i++) {
    if (progress >= ach.tiers[i].target) tier = i;
    else break;
  }
  return tier;
}
