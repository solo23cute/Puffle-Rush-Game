/**
 * The plan stages. Stages 1 to 4 are the four original routes. Stages 5 and 6
 * are the two bright candy-dream levels: Candy Rush and Cloud Castle Dream.
 * Each stage has its own sky, fog, pace, length and jump feel. A run starts at
 * the chosen stage, then the portals carry on through the stages in order.
 */
export const STAGES = [
  {
    n: 1,
    realm: 0,
    key: 'pastelcloudway',
    name: 'Pastel Cloudway',
    art: 'candy',
    skyTop: 0x49a8ff,
    skyMid: 0x9fd8ff,
    skyBot: 0xffdcef,
    fogColor: 0xffe4f2,
    fogDensity: 0.0044,
    trackColors: [0xffd4e9, 0xffe8c8, 0xd8f7eb, 0xd4ecff, 0xecd6ff],
    railColors: [0xff6fae, 0xffd84a, 0x7ff0e0, 0xa8d0ff],
    accentColor: 0xfff0c8,
    hurdleColor: 0xff85b3,
    speed: 25,
    length: 950,
    gravity: -44,
    jumpForce: 17.2,
    swatch: 'linear-gradient(135deg, #8ed0ff, #ffc4e2, #ffe27a)',
  },
  {
    n: 2,
    realm: 1,
    key: 'berryswirl',
    name: 'Berry Swirl Sunset',
    art: 'candy',
    skyTop: 0x6f92ff,
    skyMid: 0xffb0d4,
    skyBot: 0xffe2a8,
    fogColor: 0xffd8e2,
    fogDensity: 0.0046,
    trackColors: [0xffc2d4, 0xffd8be, 0xfff1c9, 0xffcfd2, 0xf3c4fb],
    railColors: [0xff62c8, 0xffe47a, 0xff8fb0, 0xc9a0ff],
    accentColor: 0xfff0dc,
    hurdleColor: 0xe11d48,
    speed: 30,
    length: 1200,
    gravity: -46,
    jumpForce: 17.8,
    swatch: 'linear-gradient(135deg, #ff8fb8, #ffd27a, #b8a8ff)',
  },
  {
    n: 3,
    realm: 2,
    key: 'starlightcrochet',
    name: 'Starlight Crochet Cosmos',
    art: 'candy',
    skyTop: 0x8aa2ff,
    skyMid: 0xd8b4ff,
    skyBot: 0xffd0e8,
    fogColor: 0xf0d8f6,
    fogDensity: 0.0044,
    trackColors: [0xd8b4fe, 0xa5f3fc, 0xfbcfe8, 0xc7d2fe, 0x99f6e4],
    railColors: [0xc084fc, 0x6ff0ff, 0xff7cd8, 0x93c5fd],
    accentColor: 0xf0e6ff,
    hurdleColor: 0xa855f7,
    speed: 33,
    length: 1450,
    gravity: -34,
    jumpForce: 16.5,
    swatch: 'linear-gradient(135deg, #c4b5fd, #ffc4e8, #8fe6ff)',
  },
  {
    n: 4,
    realm: 3,
    key: 'sugarrush',
    name: 'Sugar Rush Grand Prix',
    art: 'candy',
    skyTop: 0x4ad4ff,
    skyMid: 0xa8ecff,
    skyBot: 0xfff0c0,
    fogColor: 0xfff0dc,
    fogDensity: 0.0044,
    trackColors: [0xa5f3fc, 0xfbcfe8, 0xfde68a, 0xbbf7d0, 0xddd6fe],
    railColors: [0x6ff0ff, 0xff5fd8, 0xffe47a, 0xc084fc],
    accentColor: 0xfff0c0,
    hurdleColor: 0xf43f5e,
    speed: 38,
    length: 1750,
    gravity: -49,
    jumpForce: 18.6,
    swatch: 'linear-gradient(135deg, #6fe6ff, #ffd27a, #ff7fc8)',
  },
  {
    n: 5,
    realm: 139,
    key: 'candyrush',
    name: 'Candy Rush',
    art: 'candy',
    skyTop: 0x3fa8ff,
    skyMid: 0x7cc6ff,
    skyBot: 0xffd4ea,
    fogColor: 0xffe6f3,
    fogDensity: 0.0032,
    trackColors: [0xffd4e9, 0xffe8c8, 0xd8f7eb, 0xd4ecff, 0xecd6ff],
    railColors: [0xff5f8f, 0xffd84a, 0x7ff0e0, 0xa8d0ff],
    accentColor: 0xfff4d0,
    hurdleColor: 0xff5f8f,
    speed: 26,
    length: 1000,
    gravity: -44,
    jumpForce: 17.4,
    swatch: 'linear-gradient(135deg, #ff6f9a, #ffd45e, #8fe6ff)',
  },
  {
    n: 6,
    realm: 140,
    key: 'cloudcastle',
    name: 'Cloud Castle Dream',
    art: 'cloud',
    skyTop: 0x6a8cff,
    skyMid: 0x9fb0ff,
    skyBot: 0xffc2bc,
    fogColor: 0xffd8ec,
    fogDensity: 0.0032,
    trackColors: [0xffe6a8, 0xffd0e4, 0xe6d4ff, 0xc6e8ff, 0xc8f6e4],
    railColors: [0xff8fc8, 0xffe07a, 0x8fe6ff, 0xc4a8ff],
    accentColor: 0xfff0dc,
    hurdleColor: 0xff7fb8,
    speed: 28,
    length: 1100,
    gravity: -40,
    jumpForce: 17.2,
    swatch: 'linear-gradient(135deg, #b8a8ff, #ffc6e8, #ffe6a8)',
  },
];

/** The stage that starts on a realm number. */
export const stageForRealm = (realm) =>
  STAGES.find((s) => s.realm === realm) || STAGES[0];

/** The stage after this one. The last stage leads back to stage 1. */
export const nextStage = (stage) => STAGES[(stage.n % STAGES.length)];

/** True when the realm is one of the plan stages. */
export const isStageRealm = (realm) => STAGES.some((s) => s.realm === realm);

/** A CSS sky for the title screen, built from the stage colours. */
export const stageCssSky = (stage) =>
  `linear-gradient(180deg, ${hex(stage.skyTop)} 0%, ${hex(stage.skyMid)} 48%, ${hex(stage.skyBot)} 100%)`;

const hex = (n) => '#' + n.toString(16).padStart(6, '0');
