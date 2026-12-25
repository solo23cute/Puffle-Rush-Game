/**
 * Authored courses for plan realms and special showcase worlds.
 * Each row is [metres from the start, zero-based lane index, item code].
 * h = hurdle, f = fruit slice, b = bounce pad, g = gem,
 * d = donut arch, p = peppermint disc.
 */
import { EXPANSION_LEVEL_TYPES, EXPANSION2_LEVEL_TYPES } from './level-types.js';

const course = (rows, laneShift = 0) => rows.map(([s, lane, type]) => ({ s, lane: lane + laneShift, type })).sort((a, b) => a.s - b.s);

export const PLAN_COURSES = {
  // From pastel_sky_level.json: hurdles, fruit slices and rainbow pads, one
  // hurdle or bar per row so there is always a lane to take.
  pastelcloudway: course([
    [25, 1, 'b'], [32, 0, 'g'], [36, 0, 'g'], [45, 2, 'h'], [55, 1, 'b'],
    [62, 0, 'c'], [68, 0, 'f'], [74, 2, 'g'], [78, 2, 'g'], [86, 2, 'h'],
    [90, 1, 'b'], [96, 1, 'g'], [105, 2, 'f'], [115, 0, 'h'], [125, 1, 'g'],
    [129, 1, 'g'], [136, 2, 'c'], [145, 1, 'b'], [152, 0, 'g'], [160, 0, 'f'],
    [168, 2, 'h'], [180, 1, 'g'], [195, 2, 'f'], [204, 1, 'c'], [215, 0, 'b'],
    [224, 0, 'g'], [230, 1, 'h'], [240, 2, 'f'], [250, 0, 'b'], [262, 1, 'h'],
  ]),
  berryswirl: course([
    [24, 0, 'h'], [24, 2, 'g'], [38, 1, 'b'], [52, 2, 'f'], [66, 0, 'f'],
    [66, 1, 'g'], [82, 1, 'h'], [98, 2, 'b'], [115, 0, 'd'], [115, 1, 'h'],
    [132, 2, 'g'], [136, 2, 'g'], [155, 1, 'p'], [175, 0, 'b'], [195, 2, 'h'],
    [215, 1, 'f'], [240, 0, 'd'], [240, 2, 'f'], [265, 1, 'b'], [290, 0, 'g'],
  ]),
  starlightcrochet: course([
    [25, 1, 'b'], [40, 0, 'h'], [40, 2, 'h'], [58, 1, 'g'], [62, 1, 'g'],
    [78, 2, 'f'], [95, 0, 'b'], [115, 1, 'h'], [115, 2, 'f'], [135, 0, 'g'],
    [155, 1, 'b'], [175, 0, 'f'], [195, 2, 'h'], [220, 1, 'f'], [220, 2, 'f'],
    [245, 0, 'b'], [275, 1, 'h'], [305, 2, 'g'], [335, 0, 'f'], [355, 1, 'b'],
  ]),
  sugarrush: course([
    [22, 0, 'h'], [22, 1, 'b'], [38, 2, 'f'], [52, 0, 'f'], [52, 2, 'h'],
    [68, 1, 'g'], [72, 1, 'g'], [88, 2, 'b'], [106, 0, 'd'], [106, 1, 'p'],
    [125, 2, 'h'], [145, 0, 'b'], [165, 1, 'f'], [165, 2, 'f'], [188, 0, 'g'],
    [210, 1, 'h'], [235, 2, 'b'], [260, 0, 'p'], [260, 1, 'd'], [290, 2, 'g'],
    [320, 1, 'b'], [350, 0, 'h'], [350, 2, 'f'], [385, 1, 'g'], [410, 1, 'b'],
  ]),
  // The nine-lane Bayou keeps its previous seven running lines centered,
  // then adds two outer routes for risk/reward choices.
  bubblegumbayou: course([
    [24, 2, 'b'], [30, 1, 'g'], [34, 1, 'g'], [44, 3, 'h'], [58, 2, 'b'],
    [72, 1, 'f'], [78, 3, 'g'], [82, 3, 'g'], [96, 2, 'b'], [112, 3, 'f'],
    [126, 1, 'h'], [140, 2, 'g'], [144, 2, 'g'], [160, 2, 'b'], [176, 1, 'p'],
    [176, 3, 'd'], [196, 2, 'a'], [212, 3, 'f'], [232, 1, 'b'], [250, 2, 'h'],
    [270, 3, 'v'], [290, 2, 'b'], [320, 1, 'f'], [320, 3, 'h'], [350, 2, 'g'],
    [380, 3, 'b'], [410, 1, 'd'], [440, 2, 'p'],
    [300, 0, 'g'], [330, 4, 'f'], [365, 0, 'h'], [395, 4, 'b'],
    // Outer-lane rewards and hazards make the seven-lane width meaningful.
    [54, 5, 'g'], [104, 6, 'h'], [154, 0, 'g'], [224, 5, 'f'],
    [284, 6, 'g'], [344, 5, 'h'], [424, 6, 'b'],
    // New outermost lanes: a safer gem ribbon on the left and a riskier
    // bounce-and-hurdle sequence on the right.
    [88, -1, 'g'], [188, 7, 'b'], [258, -1, 'f'], [388, 7, 'h'],
    [452, -1, 'g'],
  ], 1),
  neonnectar: course([
    [22, 0, 'h'], [22, 2, 'g'], [36, 1, 'b'], [50, 2, 'f'], [64, 0, 'h'],
    [64, 1, 'g'], [80, 1, 'b'], [96, 2, 'h'], [112, 0, 'f'], [112, 2, 'g'],
    [130, 1, 'b'], [148, 0, 'h'], [148, 2, 'h'], [168, 1, 'g'], [172, 1, 'g'],
    [190, 2, 'f'], [210, 0, 'b'], [230, 1, 'h'], [252, 2, 'g'], [274, 0, 'f'],
    [296, 1, 'b'], [320, 2, 'h'], [344, 0, 'g'], [368, 1, 'f'], [392, 2, 'b'],
    [420, 0, 'h'], [450, 1, 'g'], [480, 2, 'f'],
  ]),
  opaltundra: course([
    [25, 1, 'b'], [40, 0, 'h'], [40, 2, 'h'], [56, 1, 'g'], [60, 1, 'g'],
    [76, 2, 'f'], [92, 0, 'b'], [110, 1, 'h'], [110, 2, 'f'], [128, 0, 'g'],
    [146, 1, 'b'], [164, 0, 'f'], [182, 2, 'h'], [202, 1, 'f'], [202, 2, 'f'],
    [222, 0, 'b'], [244, 1, 'h'], [266, 2, 'g'], [288, 0, 'f'], [310, 1, 'b'],
    [334, 2, 'h'], [358, 0, 'g'], [382, 1, 'f'], [406, 2, 'b'], [432, 0, 'h'],
    [458, 1, 'g'], [486, 2, 'f'], [514, 1, 'b'], [544, 0, 'h'], [574, 2, 'g'],
  ]),
  cinnamonspire: course([
    [22, 0, 'h'], [22, 1, 'b'], [36, 2, 'f'], [50, 0, 'f'], [50, 2, 'h'],
    [66, 1, 'g'], [70, 1, 'g'], [86, 2, 'b'], [104, 0, 'd'], [104, 1, 'p'],
    [122, 2, 'h'], [142, 0, 'b'], [162, 1, 'f'], [162, 2, 'f'], [184, 0, 'g'],
    [206, 1, 'h'], [230, 2, 'b'], [254, 0, 'p'], [254, 1, 'd'], [280, 2, 'g'],
    [306, 1, 'b'], [334, 0, 'h'], [334, 2, 'f'], [362, 1, 'g'], [390, 1, 'b'],
    [420, 0, 'h'], [450, 2, 'f'], [480, 1, 'g'], [510, 0, 'b'], [540, 2, 'd'],
    [570, 1, 'p'], [600, 0, 'g'], [630, 2, 'b'], [660, 1, 'h'], [690, 0, 'f'],
  ]),
  lagoonlace: course([
    [24, 1, 'b'], [34, 0, 'g'], [38, 0, 'g'], [50, 2, 'h'], [64, 1, 'b'],
    [80, 0, 'f'], [88, 2, 'g'], [92, 2, 'g'], [108, 1, 'b'], [126, 2, 'f'],
    [146, 0, 'h'], [166, 1, 'g'], [170, 1, 'g'], [190, 1, 'b'], [210, 0, 'f'],
    [210, 2, 'h'], [234, 1, 'a'], [258, 2, 'f'], [282, 0, 'b'], [306, 1, 'h'],
    [334, 2, 'v'], [362, 1, 'b'], [390, 0, 'f'], [390, 2, 'h'], [420, 1, 'g'],
    [452, 2, 'b'], [484, 0, 'h'], [516, 1, 'f'],
  ]),
  peachparfait: course([
    [22, 0, 'h'], [22, 2, 'g'], [38, 1, 'b'], [54, 2, 'f'], [70, 0, 'h'],
    [70, 1, 'g'], [88, 1, 'b'], [106, 2, 'h'], [124, 0, 'f'], [124, 2, 'g'],
    [144, 1, 'b'], [164, 0, 'h'], [164, 2, 'h'], [186, 1, 'g'], [190, 1, 'g'],
    [212, 2, 'f'], [234, 0, 'b'], [256, 1, 'h'], [280, 2, 'a'], [304, 0, 'f'],
    [328, 1, 'b'], [354, 2, 'h'], [380, 0, 'v'], [406, 1, 'f'], [434, 2, 'b'],
    [462, 0, 'h'], [492, 1, 'g'], [522, 2, 'f'], [552, 1, 'b'], [584, 0, 'h'],
  ]),
  mintmeridian: course([
    [25, 1, 'b'], [42, 0, 'h'], [42, 2, 'h'], [60, 1, 'g'], [64, 1, 'g'],
    [82, 2, 'f'], [100, 0, 'b'], [120, 1, 'h'], [120, 2, 'f'], [140, 0, 'g'],
    [160, 1, 'b'], [180, 0, 'f'], [200, 2, 'h'], [224, 1, 'f'], [224, 2, 'f'],
    [248, 0, 'b'], [274, 1, 'h'], [300, 2, 'g'], [326, 0, 'f'], [352, 1, 'b'],
    [380, 2, 'h'], [408, 0, 'g'], [436, 1, 'f'], [464, 2, 'b'], [494, 0, 'h'],
    [524, 1, 'g'], [556, 2, 'f'], [588, 1, 'b'], [620, 0, 'h'], [654, 2, 'g'],
  ]),
  violetvortex: course([
    [22, 0, 'h'], [22, 1, 'b'], [38, 2, 'f'], [54, 0, 'f'], [54, 2, 'h'],
    [72, 1, 'g'], [76, 1, 'g'], [94, 2, 'b'], [114, 0, 'h'], [114, 1, 'f'],
    [134, 2, 'h'], [156, 0, 'b'], [178, 1, 'f'], [178, 2, 'f'], [202, 0, 'g'],
    [226, 1, 'h'], [252, 2, 'b'], [278, 0, 'f'], [278, 1, 'h'], [306, 2, 'g'],
    [334, 1, 'b'], [364, 0, 'h'], [364, 2, 'f'], [394, 1, 'g'], [424, 1, 'b'],
    [456, 0, 'h'], [488, 2, 'f'], [520, 1, 'g'], [552, 0, 'b'], [584, 2, 'h'],
    [618, 1, 'f'], [652, 0, 'g'], [686, 2, 'b'], [720, 1, 'h'], [754, 0, 'f'],
  ]),
  rosereef: course([
    [24, 1, 'b'], [36, 0, 'g'], [40, 0, 'g'], [52, 2, 'h'], [66, 1, 'b'],
    [82, 0, 'f'], [90, 2, 'g'], [94, 2, 'g'], [110, 1, 'b'], [128, 2, 'f'],
    [148, 0, 'h'], [170, 1, 'g'], [174, 1, 'g'], [196, 1, 'b'], [218, 0, 'f'],
    [218, 2, 'h'], [244, 1, 'g'], [270, 2, 'f'], [296, 0, 'b'], [322, 1, 'h'],
    [352, 2, 'g'], [382, 1, 'b'], [412, 0, 'f'], [412, 2, 'h'], [444, 1, 'g'],
    [478, 2, 'b'], [512, 0, 'h'],
  ]),
  lemonlane: course([
    [22, 0, 'h'], [22, 2, 'g'], [40, 1, 'b'], [58, 2, 'f'], [76, 0, 'h'],
    [76, 1, 'g'], [96, 1, 'b'], [116, 2, 'h'], [136, 0, 'f'], [136, 2, 'g'],
    [158, 1, 'b'], [180, 0, 'h'], [180, 2, 'h'], [204, 1, 'g'], [208, 1, 'g'],
    [232, 2, 'f'], [256, 0, 'b'], [282, 1, 'h'], [308, 2, 'g'], [334, 0, 'f'],
    [362, 1, 'b'], [390, 2, 'h'], [420, 0, 'g'], [450, 1, 'f'], [482, 2, 'b'],
    [514, 0, 'h'], [548, 1, 'g'], [582, 2, 'f'],
  ]),
  frostfern: course([
    [25, 1, 'b'], [44, 0, 'h'], [44, 2, 'h'], [64, 1, 'g'], [68, 1, 'g'],
    [88, 2, 'f'], [108, 0, 'b'], [130, 1, 'h'], [130, 2, 'f'], [152, 0, 'g'],
    [174, 1, 'b'], [196, 0, 'f'], [218, 2, 'h'], [244, 1, 'f'], [244, 2, 'f'],
    [270, 0, 'b'], [298, 1, 'h'], [326, 2, 'g'], [354, 0, 'f'], [382, 1, 'b'],
    [412, 2, 'h'], [442, 0, 'g'], [472, 1, 'f'], [502, 2, 'b'], [534, 0, 'h'],
    [566, 1, 'g'], [600, 2, 'f'], [634, 1, 'b'], [668, 0, 'h'],
  ]),
  amberautumn: course([
    [22, 0, 'h'], [22, 1, 'b'], [40, 2, 'f'], [58, 0, 'f'], [58, 2, 'h'],
    [78, 1, 'g'], [82, 1, 'g'], [102, 2, 'b'], [124, 0, 'h'], [124, 1, 'f'],
    [146, 2, 'h'], [170, 0, 'b'], [194, 1, 'f'], [194, 2, 'f'], [220, 0, 'g'],
    [246, 1, 'h'], [274, 2, 'b'], [302, 0, 'f'], [302, 1, 'h'], [332, 2, 'g'],
    [362, 1, 'b'], [394, 0, 'h'], [394, 2, 'f'], [426, 1, 'g'], [458, 1, 'b'],
    [492, 0, 'h'], [526, 2, 'f'], [560, 1, 'g'], [594, 0, 'b'], [628, 2, 'h'],
    [664, 1, 'f'], [700, 0, 'g'], [736, 2, 'b'],
  ]),
  pearlpier: course([
    [22, 0, 'h'], [22, 1, 'b'], [40, 2, 'f'], [58, 0, 'f'], [58, 2, 'h'],
    [78, 1, 'g'], [82, 1, 'g'], [102, 2, 'b'], [124, 0, 'h'], [124, 1, 'f'],
    [146, 2, 'h'], [170, 0, 'b'], [194, 1, 'f'], [194, 2, 'f'], [220, 0, 'g'],
    [246, 1, 'h'], [274, 2, 'b'], [302, 0, 'f'], [302, 1, 'h'], [332, 2, 'g'],
    [362, 1, 'b'], [394, 0, 'h'], [394, 2, 'f'], [426, 1, 'g'], [458, 1, 'b'],
    [492, 0, 'h'], [526, 2, 'f'], [560, 1, 'g'], [594, 0, 'b'], [628, 2, 'h'],
    [664, 1, 'f'], [700, 0, 'g'], [736, 2, 'b'], [772, 1, 'h'], [808, 0, 'f'],
  ]),
  // The four picture levels: glitter swirl, ribbon sky, moon drift, cosmos.
  glitterswirl: course([
    [24, 1, 'b'], [34, 0, 'g'], [38, 0, 'g'], [52, 2, 'h'], [68, 1, 'b'],
    [86, 0, 'f'], [94, 2, 'g'], [98, 2, 'g'], [116, 1, 'b'], [136, 2, 'f'],
    [158, 0, 'h'], [180, 1, 'g'], [184, 1, 'g'], [208, 1, 'b'], [232, 0, 'f'],
    [232, 2, 'h'], [258, 1, 'g'], [284, 2, 'f'], [310, 0, 'b'], [338, 1, 'h'],
    [368, 2, 'g'], [398, 1, 'b'], [430, 0, 'f'], [430, 2, 'h'], [462, 1, 'g'],
    [496, 2, 'b'], [530, 0, 'h'], [565, 1, 'f'], [600, 2, 'g'], [636, 1, 'b'],
    [672, 0, 'h'], [708, 2, 'f'], [744, 1, 'g'], [780, 0, 'b'], [816, 2, 'h'],
  ]),
  iridescent: course([
    [24, 0, 'h'], [24, 2, 'g'], [40, 1, 'b'], [56, 2, 'f'], [74, 0, 'f'],
    [74, 1, 'g'], [92, 1, 'h'], [112, 2, 'b'], [134, 0, 'h'], [134, 1, 'h'],
    [156, 2, 'g'], [160, 2, 'g'], [184, 1, 'f'], [210, 0, 'b'], [236, 2, 'h'],
    [262, 1, 'f'], [290, 0, 'h'], [290, 2, 'f'], [320, 1, 'b'], [350, 0, 'g'],
    [382, 2, 'b'], [414, 1, 'h'], [446, 0, 'f'],
  ]),
  candymoon: course([
    [25, 1, 'b'], [42, 0, 'h'], [42, 2, 'h'], [60, 1, 'g'], [64, 1, 'g'],
    [82, 2, 'f'], [102, 0, 'b'], [124, 1, 'd'], [124, 2, 'f'], [146, 0, 'g'],
    [168, 1, 'b'], [192, 0, 'p'], [216, 2, 'h'], [240, 1, 'f'], [240, 2, 'f'],
    [266, 0, 'b'], [292, 1, 'h'], [320, 2, 'g'], [350, 0, 'p'], [380, 1, 'b'],
    [412, 2, 'd'], [446, 0, 'g'], [480, 1, 'f'], [516, 2, 'b'], [552, 0, 'h'],
  ]),
  candyfloss: course([
    [22, 0, 'h'], [22, 1, 'b'], [40, 2, 'f'], [58, 0, 'f'], [58, 2, 'h'],
    [78, 1, 'g'], [82, 1, 'g'], [102, 2, 'b'], [124, 0, 'd'], [124, 1, 'p'],
    [146, 2, 'h'], [170, 0, 'b'], [194, 1, 'f'], [194, 2, 'f'], [220, 0, 'g'],
    [246, 1, 'h'], [274, 2, 'b'], [302, 0, 'p'], [302, 1, 'd'], [332, 2, 'g'],
    [362, 1, 'b'], [394, 0, 'h'], [394, 2, 'f'], [426, 1, 'g'], [458, 1, 'b'],
    [492, 0, 'h'], [526, 2, 'f'], [560, 1, 'g'], [596, 0, 'b'], [630, 2, 'd'],
  ]),
  // The four newest picture levels: sparkle galaxy, gummy stars, candy fruit
  // garden and woolly cosmos.
  starglitter: course([
    [24, 1, 'b'], [40, 0, 'h'], [40, 2, 'g'], [58, 1, 'f'], [78, 2, 'b'],
    [98, 0, 'g'], [98, 2, 'g'], [120, 1, 'h'], [142, 2, 'f'], [166, 0, 'b'],
    [190, 1, 'h'], [190, 2, 'g'], [216, 0, 'f'], [242, 1, 'b'], [268, 2, 'h'],
    [296, 0, 'a'], [324, 1, 'f'], [352, 2, 'b'], [382, 0, 'h'], [412, 1, 'v'],
    [442, 2, 'f'], [472, 0, 'b'],
  ]),
  gummystars: course([
    [22, 0, 'h'], [22, 2, 'g'], [40, 1, 'f'], [58, 2, 'b'], [78, 0, 'h'],
    [98, 1, 'g'], [98, 2, 'g'], [118, 0, 'f'], [140, 1, 'b'], [162, 2, 'h'],
    [186, 0, 'g'], [210, 1, 'f'], [234, 2, 'b'], [258, 0, 'h'], [284, 1, 'g'],
    [310, 2, 'f'], [338, 0, 'b'], [366, 1, 'h'], [394, 2, 'g'], [424, 0, 'f'],
    [454, 1, 'b'], [484, 2, 'h'], [512, 0, 'g'],
  ]),
  fruitparade: course([
    [24, 1, 'f'], [24, 2, 'g'], [44, 0, 'h'], [64, 1, 'b'], [84, 2, 'g'],
    [104, 0, 'f'], [126, 1, 'h'], [148, 2, 'b'], [172, 0, 'g'], [196, 1, 'f'],
    [196, 2, 'f'], [222, 0, 'h'], [248, 1, 'b'], [274, 2, 'g'], [302, 0, 'f'],
    [330, 1, 'h'], [358, 2, 'b'], [388, 0, 'g'], [418, 1, 'f'], [446, 2, 'h'],
    [476, 0, 'b'], [506, 1, 'g'], [536, 2, 'f'], [566, 0, 'h'], [596, 1, 'b'],
    [626, 2, 'g'],
  ]),
  woolcosmos: course([
    [22, 0, 'g'], [22, 2, 'h'], [42, 1, 'b'], [62, 2, 'f'], [82, 0, 'g'],
    [104, 1, 'h'], [126, 2, 'b'], [150, 0, 'f'], [174, 1, 'g'], [174, 2, 'g'],
    [200, 0, 'h'], [226, 1, 'b'], [252, 2, 'f'], [280, 0, 'g'], [308, 1, 'h'],
    [336, 2, 'b'], [366, 0, 'f'], [396, 1, 'g'], [426, 2, 'h'], [456, 0, 'b'],
    [488, 1, 'f'], [520, 2, 'g'], [552, 0, 'h'], [584, 1, 'b'], [616, 2, 'f'],
    [648, 0, 'g'], [680, 1, 'h'], [712, 2, 'b'],
  ]),
  // The four newest picture levels: marshmallow swirl, buttercream rainbow,
  // wool rainbow clouds and cuddle cloud garden.
  mallowswirl: course([
    [24, 1, 'b'], [24, 2, 'g'], [42, 0, 'h'], [62, 1, 'f'], [84, 2, 'b'],
    [106, 0, 'g'], [130, 1, 'h'], [130, 2, 'h'], [156, 0, 'f'], [182, 1, 'b'],
    [208, 2, 'g'], [236, 0, 'h'], [264, 1, 'f'], [294, 2, 'b'], [324, 0, 'g'],
    [354, 1, 'h'], [386, 2, 'f'], [418, 0, 'b'], [450, 1, 'g'], [482, 2, 'h'],
  ]),
  creamrainbow: course([
    [22, 0, 'h'], [22, 2, 'g'], [40, 1, 'f'], [60, 2, 'b'], [82, 0, 'g'],
    [104, 1, 'h'], [126, 2, 'f'], [150, 0, 'b'], [174, 1, 'g'], [174, 2, 'g'],
    [200, 0, 'h'], [226, 1, 'f'], [254, 2, 'b'], [282, 0, 'g'], [310, 1, 'h'],
    [340, 2, 'f'], [370, 0, 'b'], [402, 1, 'g'], [434, 2, 'h'], [466, 0, 'f'],
    [498, 1, 'b'], [532, 2, 'g'], [566, 0, 'h'],
  ]),
  woolrainbow: course([
    [24, 1, 'f'], [40, 0, 'g'], [40, 2, 'h'], [60, 1, 'b'], [82, 2, 'g'],
    [104, 0, 'f'], [128, 1, 'h'], [152, 2, 'b'], [178, 0, 'g'], [204, 1, 'f'],
    [204, 2, 'f'], [232, 0, 'h'], [260, 1, 'b'], [288, 2, 'g'], [318, 0, 'f'],
    [348, 1, 'h'], [378, 2, 'b'], [410, 0, 'g'], [442, 1, 'f'], [474, 2, 'h'],
    [508, 0, 'b'], [542, 1, 'g'], [576, 2, 'f'], [610, 0, 'h'], [644, 1, 'b'],
    [678, 2, 'g'],
  ]),
  cuddlecloud: course([
    [22, 0, 'b'], [22, 2, 'g'], [42, 1, 'h'], [64, 2, 'f'], [86, 0, 'g'],
    [110, 1, 'b'], [134, 2, 'h'], [158, 0, 'f'], [184, 1, 'g'], [184, 2, 'g'],
    [210, 0, 'b'], [238, 1, 'h'], [266, 2, 'f'], [296, 0, 'g'], [326, 1, 'b'],
    [356, 2, 'h'], [388, 0, 'f'], [420, 1, 'g'], [452, 2, 'b'], [486, 0, 'h'],
    [520, 1, 'f'], [554, 2, 'g'], [588, 0, 'b'], [622, 1, 'h'], [656, 2, 'f'],
    [690, 0, 'g'], [724, 1, 'b'], [758, 2, 'h'],
  ]),
  prismhollow: course([
    [20, 1, 'g'], [34, 0, 'h'], [48, 2, 'g'], [52, 0, 'q'], [64, 1, 'b'],
    [76, 2, 'r'], [82, 0, 'f'], [100, 2, 'h'], [112, 1, 't'], [120, 1, 'g'],
    [142, 0, 'b'], [164, 2, 'f'], [188, 1, 'h'], [214, 0, 'g'], [240, 2, 'b'],
    [268, 1, 'a'], [296, 0, 'h'], [302, 0, 'q'], [302, 2, 'r'], [312, 1, 'g'],
    [326, 2, 'g'], [358, 1, 'b'], [392, 0, 'f'], [410, 0, 'r'], [410, 1, 'q'],
    [420, 2, 'g'], [428, 2, 'h'], [466, 1, 'g'], [474, 0, 'a'], [506, 0, 'b'], [510, 1, 'h'],
    [548, 2, 'f'], [578, 0, 'b'], [592, 1, 'h'], [612, 1, 'a'], [620, 2, 'w'], [638, 0, 'g'],
    [646, 2, 'f'], [680, 0, 'g'], [686, 2, 'b'], [714, 1, 'h'], [744, 2, 'b'],
    [156, 1, 'w'], [346, 0, 'w'],
  ]),
  infernorush: course([[24,2,"b"],[42,0,"g"],[58,4,"h"],[76,2,"g"],[94,1,"h"],[112,3,"b"],[132,0,"g"],[150,4,"d"],[168,2,"h"],[188,1,"g"],[208,3,"c"],[228,0,"b"],[248,4,"g"],[268,2,"h"],[288,1,"f"],[308,3,"g"],[328,0,"d"],[348,4,"b"],[368,2,"h"],[388,1,"g"],[408,3,"p"],[428,0,"b"],[448,4,"h"],[468,2,"g"],[488,1,"a"],[508,3,"h"],[528,0,"g"],[548,4,"b"],[568,2,"d"],[588,1,"g"],[608,3,"h"],[628,0,"b"],[648,4,"g"],[668,2,"h"],[688,1,"f"],[708,3,"b"],[728,0,"g"],[748,4,"h"],[768,2,"g"],[788,1,"b"]]),
  crystalvolcano: course([[24,2,"g"],[42,0,"h"],[60,4,"g"],[78,2,"b"],[96,1,"d"],[114,3,"g"],[132,0,"c"],[150,4,"b"],[168,2,"h"],[186,1,"g"],[204,3,"f"],[222,0,"b"],[240,4,"d"],[258,2,"g"],[276,1,"h"],[294,3,"g"],[312,0,"b"],[330,4,"h"],[348,2,"a"],[366,1,"g"],[384,3,"b"],[402,0,"d"],[420,4,"g"],[438,2,"h"],[456,1,"b"],[474,3,"g"],[492,0,"h"],[510,4,"d"],[528,2,"g"],[546,1,"b"],[564,3,"h"],[582,0,"g"],[600,4,"b"],[618,2,"d"],[636,1,"g"],[654,3,"h"],[672,0,"b"],[690,4,"g"],[708,2,"h"],[726,1,"a"],[744,3,"g"],[762,0,"b"],[780,4,"h"]]),
  blueflamecavern: course([[24,2,"b"],[42,0,"h"],[60,4,"g"],[78,1,"g"],[96,3,"h"],[114,2,"d"],[132,0,"b"],[150,4,"h"],[168,1,"g"],[186,3,"b"],[204,2,"h"],[222,0,"g"],[240,4,"d"],[258,1,"b"],[276,3,"g"],[294,2,"c"],[312,0,"h"],[330,4,"g"],[348,1,"b"],[366,3,"h"],[384,2,"g"],[402,0,"d"],[420,4,"b"],[438,1,"h"],[456,3,"g"],[474,2,"b"],[492,0,"h"],[510,4,"g"],[528,1,"d"],[546,3,"b"],[564,2,"h"],[582,0,"g"],[600,4,"b"],[618,1,"h"],[636,3,"g"],[654,2,"d"],[672,0,"b"],[690,4,"h"],[708,1,"g"],[726,3,"b"],[744,2,"h"],[762,0,"g"],[780,4,"d"],[798,1,"b"]]),
  toxicmagma: course([[24,2,"g"],[42,0,"h"],[60,4,"b"],[78,1,"d"],[96,3,"g"],[114,2,"h"],[132,0,"b"],[150,4,"g"],[168,1,"h"],[186,3,"d"],[204,2,"b"],[222,0,"g"],[240,4,"h"],[258,1,"f"],[276,3,"b"],[294,2,"g"],[312,0,"d"],[330,4,"h"],[348,1,"b"],[366,3,"g"],[384,2,"h"],[402,0,"b"],[420,4,"d"],[438,1,"g"],[456,3,"h"],[474,2,"b"],[492,0,"g"],[510,4,"h"],[528,1,"d"],[546,3,"b"],[564,2,"g"],[582,0,"h"],[600,4,"b"],[618,1,"g"],[636,3,"d"],[654,2,"h"],[672,0,"b"],[690,4,"g"],[708,1,"h"],[726,3,"b"],[744,2,"g"],[762,0,"d"],[780,4,"h"],[798,1,"b"]]),
  shadowvolcano: course([[24,2,"h"],[42,0,"g"],[60,4,"b"],[78,1,"h"],[96,3,"g"],[114,2,"d"],[132,0,"b"],[150,4,"h"],[168,1,"g"],[186,3,"p"],[204,2,"b"],[222,0,"h"],[240,4,"g"],[258,1,"d"],[276,3,"b"],[294,2,"h"],[312,0,"g"],[330,4,"b"],[348,1,"h"],[366,3,"g"],[384,2,"d"],[402,0,"b"],[420,4,"h"],[438,1,"g"],[456,3,"b"],[474,2,"h"],[492,0,"d"],[510,4,"g"],[528,1,"b"],[546,3,"h"],[564,2,"g"],[582,0,"b"],[600,4,"h"],[618,1,"d"],[636,3,"g"],[654,2,"b"],[672,0,"h"],[690,4,"g"],[708,1,"b"],[726,3,"h"],[744,2,"g"],[762,0,"d"],[780,4,"b"],[798,1,"h"],[816,3,"g"]]),
  frozenvolcano: course([[24,2,"b"],[42,0,"g"],[60,4,"h"],[78,1,"b"],[96,3,"g"],[114,2,"h"],[132,0,"d"],[150,4,"b"],[168,1,"g"],[186,3,"h"],[204,2,"b"],[222,0,"g"],[240,4,"d"],[258,1,"h"],[276,3,"b"],[294,2,"g"],[312,0,"h"],[330,4,"b"],[348,1,"d"],[366,3,"g"],[384,2,"h"],[402,0,"b"],[420,4,"g"],[438,1,"h"],[456,3,"d"],[474,2,"b"],[492,0,"g"],[510,4,"h"],[528,1,"b"],[546,3,"g"],[564,2,"d"],[582,0,"h"],[600,4,"b"],[618,1,"g"],[636,3,"h"],[654,2,"b"],[672,0,"d"],[690,4,"g"],[708,1,"h"],[726,3,"b"],[744,2,"g"],[762,0,"h"],[780,4,"d"],[798,1,"b"]]),
  rainbowmagma: course([[24,2,"g"],[42,0,"h"],[60,4,"b"],[78,1,"g"],[96,3,"d"],[114,2,"b"],[132,0,"h"],[150,4,"g"],[168,1,"b"],[186,3,"h"],[204,2,"d"],[222,0,"g"],[240,4,"b"],[258,1,"h"],[276,3,"g"],[294,2,"a"],[312,0,"b"],[330,4,"h"],[348,1,"g"],[366,3,"d"],[384,2,"b"],[402,0,"h"],[420,4,"g"],[438,1,"b"],[456,3,"h"],[474,2,"d"],[492,0,"g"],[510,4,"b"],[528,1,"h"],[546,3,"g"],[564,2,"a"],[582,0,"b"],[600,4,"h"],[618,1,"g"],[636,3,"d"],[654,2,"b"],[672,0,"h"],[690,4,"g"],[708,1,"b"],[726,3,"h"],[744,2,"d"],[762,0,"g"],[780,4,"b"],[798,1,"h"]]),
  thundervolcano: course([[24,2,"b"],[42,0,"h"],[60,4,"g"],[78,1,"d"],[96,3,"b"],[114,2,"h"],[132,0,"g"],[150,4,"b"],[168,1,"h"],[186,3,"g"],[204,2,"d"],[222,0,"b"],[240,4,"h"],[258,1,"g"],[276,3,"b"],[294,2,"h"],[312,0,"d"],[330,4,"g"],[348,1,"b"],[366,3,"h"],[384,2,"g"],[402,0,"b"],[420,4,"d"],[438,1,"h"],[456,3,"g"],[474,2,"b"],[492,0,"h"],[510,4,"g"],[528,1,"d"],[546,3,"b"],[564,2,"h"],[582,0,"g"],[600,4,"b"],[618,1,"h"],[636,3,"d"],[654,2,"g"],[672,0,"b"],[690,4,"h"],[708,1,"g"],[726,3,"b"],[744,2,"d"],[762,0,"h"],[780,4,"g"],[798,1,"b"],[816,3,"h"]]),
  ancientlavatemple: course([[24,2,"g"],[42,0,"h"],[60,4,"b"],[78,1,"d"],[96,3,"g"],[114,2,"h"],[132,0,"b"],[150,4,"g"],[168,1,"d"],[186,3,"h"],[204,2,"b"],[222,0,"g"],[240,4,"h"],[258,1,"b"],[276,3,"d"],[294,2,"g"],[312,0,"h"],[330,4,"b"],[348,1,"g"],[366,3,"d"],[384,2,"h"],[402,0,"b"],[420,4,"g"],[438,1,"h"],[456,3,"b"],[474,2,"d"],[492,0,"g"],[510,4,"h"],[528,1,"b"],[546,3,"g"],[564,2,"h"],[582,0,"d"],[600,4,"b"],[618,1,"g"],[636,3,"h"],[654,2,"b"],[672,0,"g"],[690,4,"d"],[708,1,"h"],[726,3,"b"],[744,2,"g"],[762,0,"h"],[780,4,"b"],[798,1,"d"]]),
  cosmicvolcano: course([[24,2,"b"],[42,0,"g"],[60,4,"h"],[78,1,"d"],[96,3,"g"],[114,2,"b"],[132,0,"h"],[150,4,"g"],[168,1,"b"],[186,3,"d"],[204,2,"h"],[222,0,"g"],[240,4,"b"],[258,1,"h"],[276,3,"g"],[294,2,"a"],[312,0,"b"],[330,4,"h"],[348,1,"d"],[366,3,"g"],[384,2,"b"],[402,0,"h"],[420,4,"g"],[438,1,"b"],[456,3,"d"],[474,2,"h"],[492,0,"g"],[510,4,"b"],[528,1,"h"],[546,3,"g"],[564,2,"a"],[582,0,"b"],[600,4,"h"],[618,1,"d"],[636,3,"g"],[654,2,"b"],[672,0,"h"],[690,4,"g"],[708,1,"b"],[726,3,"d"],[744,2,"h"],[762,0,"g"],[780,4,"b"],[798,1,"h"],[816,3,"g"],[834,2,"b"],[852,0,"d"],[870,4,"g"]]),
};

// Signature hazard additions use existing, collidable runtime obstacle types.
// Shared obstacle code continues to own collision and physics.
const VOLCANO_SIGNATURE_COURSES = {
  infernorush: [[70, 0, 'e'], [170, 4, 'j'], [270, 1, 'l'], [370, 3, 'e'], [470, 0, 'j'], [570, 4, 'l'], [670, 1, 'e'], [770, 3, 'j']],
  crystalvolcano: [[68, 0, 'o'], [158, 4, 'r'], [248, 1, 't'], [338, 3, 'o'], [428, 0, 'r'], [518, 4, 't'], [608, 1, 'o'], [698, 3, 'r'], [788, 0, 't']],
  blueflamecavern: [[66, 0, 'e'], [156, 4, 'k'], [246, 1, 'u'], [336, 3, 'e'], [426, 0, 'k'], [516, 4, 'u'], [606, 1, 'e'], [696, 3, 'k'], [786, 0, 'u']],
  toxicmagma: [[64, 0, 'l'], [154, 4, 'k'], [244, 1, 'e'], [334, 3, 'l'], [424, 0, 'k'], [514, 4, 'e'], [604, 1, 'l'], [694, 3, 'k'], [784, 0, 'e']],
  shadowvolcano: [[62, 0, 'm'], [152, 4, 'j'], [242, 1, 'x'], [332, 3, 'm'], [422, 0, 'j'], [512, 4, 'x'], [602, 1, 'm'], [692, 3, 'j'], [782, 0, 'x'], [872, 4, 'm']],
  frozenvolcano: [[70, 0, 'n'], [160, 4, 'j'], [250, 1, 'l'], [340, 3, 'n'], [430, 0, 'j'], [520, 4, 'l'], [610, 1, 'n'], [700, 3, 'j'], [790, 0, 'l']],
  rainbowmagma: [[66, 0, 'o'], [156, 4, 'm'], [246, 1, 'y'], [336, 3, 'o'], [426, 0, 'm'], [516, 4, 'y'], [606, 1, 'o'], [696, 3, 'm'], [786, 0, 'y']],
  thundervolcano: [[64, 0, 'e'], [154, 4, 'u'], [244, 1, 'l'], [334, 3, 'e'], [424, 0, 'u'], [514, 4, 'l'], [604, 1, 'e'], [694, 3, 'u'], [784, 0, 'l'], [874, 4, 'e']],
  ancientlavatemple: [[66, 0, 'j'], [156, 4, 'u'], [246, 1, 'm'], [336, 3, 'j'], [426, 0, 'u'], [516, 4, 'm'], [606, 1, 'j'], [696, 3, 'u'], [786, 0, 'm']],
  cosmicvolcano: [[62, 0, 'm'], [152, 4, 'x'], [242, 1, 'o'], [332, 3, 'm'], [422, 0, 'x'], [512, 4, 'o'], [602, 1, 'm'], [692, 3, 'x'], [782, 0, 'o'], [872, 4, 'm']],
};
for (const [id, rows] of Object.entries(VOLCANO_SIGNATURE_COURSES)) {
  PLAN_COURSES[id].push(...course(rows));
  PLAN_COURSES[id].sort((a, b) => a.s - b.s);
}

export const PLAN_META = {
  pastelcloudway: { speed: 18, length: 442, props: ['castle', 'cloud', 'lollipop', 'moon', 'sun', 'cottage', 'cottonTree', 'iceCone'] },
  berryswirl: { speed: 22, length: 544, props: ['castle', 'cloud', 'lollipop', 'cottage', 'cottonTree', 'iceCone'] },
  starlightcrochet: { speed: 25, length: 646, props: ['moon', 'sun', 'cloud'] },
  sugarrush: { speed: 29, length: 748, props: ['castle', 'cloud', 'lollipop', 'sun', 'cottage', 'cottonTree', 'iceCone'] },
  bubblegumbayou: { speed: 20, length: 480, laneCount: 9, props: ['cloud', 'lollipop', 'castle', 'cottage', 'cottonTree', 'iceCone'] },
  neonnectar: { speed: 23, length: 560, props: ['moon', 'sun', 'cloud'] },
  opaltundra: { speed: 26, length: 650, props: ['moon', 'cloud', 'sun'] },
  cinnamonspire: { speed: 30, length: 740, props: ['sun', 'castle', 'lollipop', 'cloud', 'cottage', 'cottonTree', 'iceCone'] },
  lagoonlace: { speed: 21, length: 540, props: ['cloud', 'moon', 'lollipop', 'castle'] },
  peachparfait: { speed: 24, length: 590, props: ['sun', 'cloud', 'castle'] },
  mintmeridian: { speed: 27, length: 680, props: ['sun', 'moon', 'cloud', 'lollipop'] },
  violetvortex: { speed: 32, length: 780, props: ['moon', 'sun', 'castle', 'cloud'] },
  rosereef: { speed: 22, length: 520, props: ['cloud', 'lollipop', 'castle', 'moon'] },
  lemonlane: { speed: 25, length: 600, props: ['sun', 'cloud', 'castle'] },
  frostfern: { speed: 28, length: 690, props: ['moon', 'cloud', 'sun', 'lollipop'] },
  amberautumn: { speed: 31, length: 760, props: ['sun', 'castle', 'cloud'] },
  pearlpier: { speed: 34, length: 830, props: ['sun', 'moon', 'cloud', 'castle'] },
  glitterswirl: { speed: 36, length: 850, props: ['sun', 'cloud', 'castle', 'lollipop'] },
  iridescent: { speed: 22, length: 500, props: ['moon', 'cloud', 'sun'] },
  candymoon: { speed: 25, length: 590, props: ['moon', 'cloud', 'castle'] },
  candyfloss: { speed: 28, length: 660, props: ['moon', 'sun', 'cloud', 'castle'] },
  starglitter: { speed: 23, length: 520, props: ['moon', 'cloud', 'castle', 'sun'] },
  gummystars: { speed: 26, length: 580, props: ['moon', 'sun', 'cloud'] },
  fruitparade: { speed: 29, length: 690, props: ['sun', 'cloud', 'castle', 'lollipop'] },
  woolcosmos: { speed: 32, length: 780, props: ['moon', 'sun', 'cloud', 'castle'] },
  mallowswirl: { speed: 22, length: 500, props: ['cloud', 'moon', 'castle', 'lollipop'] },
  creamrainbow: { speed: 25, length: 600, props: ['sun', 'cloud', 'castle', 'lollipop'] },
  woolrainbow: { speed: 28, length: 700, props: ['moon', 'sun', 'cloud', 'castle'] },
  cuddlecloud: { speed: 31, length: 800, props: ['cloud', 'sun', 'lollipop', 'castle'] },
  prismhollow: { speed: 27, length: 760, props: ['moon', 'sun', 'cloud', 'castle'] },
  infernorush: { speed: 20, length: 850, laneCount: 5, props: ['castle', 'sun', 'cloud'] },
  crystalvolcano: { speed: 20, length: 870, laneCount: 5, props: ['moon', 'sun', 'cloud'] },
  blueflamecavern: { speed: 21, length: 890, laneCount: 5, props: ['moon', 'cloud', 'sun'] },
  toxicmagma: { speed: 21, length: 880, laneCount: 5, props: ['cloud', 'sun', 'moon'] },
  shadowvolcano: { speed: 22, length: 900, laneCount: 5, props: ['moon', 'castle', 'cloud'] },
  frozenvolcano: { speed: 20, length: 860, laneCount: 5, props: ['moon', 'cloud', 'sun'] },
  rainbowmagma: { speed: 21, length: 880, laneCount: 5, props: ['sun', 'cloud', 'lollipop'] },
  thundervolcano: { speed: 23, length: 910, laneCount: 5, props: ['sun', 'cloud', 'moon'] },
  ancientlavatemple: { speed: 21, length: 890, laneCount: 5, props: ['castle', 'sun', 'moon'] },
  cosmicvolcano: { speed: 24, length: 940, laneCount: 5, props: ['moon', 'sun', 'cloud'] },
};


// The 600-level Candy expansion courses (levels 433-600): every one is
// a seven-lane twisting course. The reward/hazard line slaloms across
// all seven lanes and back (twists and turns), one blocking hazard at
// a time so a safe lane always exists, matching the master roadmap's
// fair-route rule. Deterministic per stage so courses never shuffle.
const TWIST_LANES = [3, 2, 1, 0, 1, 2, 3, 4, 5, 6, 5, 4];
const TWIST_TYPES = ['g', 'h', 'b', 'f', 'g', 'd', 'p', 'g'];
EXPANSION_LEVEL_TYPES.forEach((type, themeIndex) => {
  for (let stage = 0; stage < 8; stage += 1) {
    const id = `candy600-${type.id}-${stage + 1}`;
    const rows = [];
    const seed = themeIndex * 8 + stage;
    const spacing = 16 + (seed % 5);
    const start = 20 + (seed % 7);
    for (let i = 0; i < 44; i += 1) {
      const lane = TWIST_LANES[(i + seed) % TWIST_LANES.length];
      rows.push([start + i * spacing, lane, TWIST_TYPES[(i + seed) % TWIST_TYPES.length]]);
      if (i % 4 === 2) rows.push([start + i * spacing, (lane + 1 + (seed % 6)) % 7, 'g']);
    }
    PLAN_COURSES[id] = course(rows);
    PLAN_META[id] = {
      speed: 20 + (stage % 5),
      length: 920 + stage * 20,
      laneCount: 7,
      route: 'twists-turns',
      props: [['cloud', 'lollipop', 'castle'], ['sun', 'cloud', 'lollipop'], ['moon', 'castle', 'cloud']][(themeIndex + stage) % 3],
    };
  }
});

// The Alien Candy courses (levels 601-608): seven-lane twisting
// courses in the same fair-route style as the Candy expansion.
export const ALIEN_LEVEL_IDS = [
  'alien-saucer-landing', 'alien-moonmallow', 'alien-comet-cove',
  'alien-bubblegum-nebula', 'alien-star-sprinkle', 'alien-gumdrop-galaxy',
  'alien-moon-base', 'alien-rainbow-rocket',
];
ALIEN_LEVEL_IDS.forEach((id, stage) => {
  const rows = [];
  const seed = 600 + stage;
  const spacing = 16 + (seed % 5);
  const start = 20 + (seed % 7);
  for (let i = 0; i < 44; i += 1) {
    const lane = TWIST_LANES[(i + seed) % TWIST_LANES.length];
    rows.push([start + i * spacing, lane, TWIST_TYPES[(i + seed) % TWIST_TYPES.length]]);
    if (i % 4 === 2) rows.push([start + i * spacing, (lane + 1 + (seed % 6)) % 7, 'g']);
  }
  PLAN_COURSES[id] = course(rows);
  PLAN_META[id] = {
    speed: 20 + (stage % 5),
    length: 920 + stage * 20,
    laneCount: 7,
    route: 'twists-turns',
    props: ['moon', 'cloud', 'castle'],
  };
});

// The remaining Candy Rush design courses (levels 609-752): the same
// seven-lane twisting fair-route generator as the first expansion,
// with its own seed range so every new course layout differs from the
// 433-608 courses while staying deterministic.
EXPANSION2_LEVEL_TYPES.forEach((type, themeIndex) => {
  for (let stage = 0; stage < 8; stage += 1) {
    const id = `candyrest-${type.id}-${stage + 1}`;
    const rows = [];
    const seed = 200 + themeIndex * 8 + stage;
    const spacing = 16 + (seed % 5);
    const start = 20 + (seed % 7);
    for (let i = 0; i < 44; i += 1) {
      const lane = TWIST_LANES[(i + seed) % TWIST_LANES.length];
      rows.push([start + i * spacing, lane, TWIST_TYPES[(i + seed) % TWIST_TYPES.length]]);
      if (i % 4 === 2) rows.push([start + i * spacing, (lane + 1 + (seed % 6)) % 7, 'g']);
    }
    PLAN_COURSES[id] = course(rows);
    PLAN_META[id] = {
      speed: 20 + (stage % 5),
      length: 920 + stage * 20,
      laneCount: 7,
      route: 'twists-turns',
      props: [['cloud', 'lollipop', 'castle'], ['sun', 'cloud', 'lollipop'], ['moon', 'castle', 'cloud']][(themeIndex + stage) % 3],
    };
  }
});

/** The obstacles a plan level can place, and the pickup it drops. */
export const PLAN_OBSTACLES = {
  // The plan's own models, from the pastel sky level file: a candy cane
  // hurdle, a duck-under cane bar, a citrus slice, a rainbow bounce pad and
  // a prism gem.
  h: 'caneHurdle',
  c: 'caneBar',
  f: 'citrusWheel',
  // Candy-realm obstacles: a glazed donut arch and a peppermint disc.
  d: 'donutArch',
  p: 'peppermint',
  b: 'bounceRainbowPad',
  g: 'gem',
  // One event that offers a gem choice in each of the three lanes.
  v: 'gem',
  // A five-gem rainbow arc rewards a well-timed jump.
  a: 'gem',
  // Prism Hollow's signature crystal hazards, shifting stepping tile,
  // and a rotating peppermint sweep that rewards a well-timed jump.
  w: 'candySpinner',
  q: 'prismGate',
  r: 'shardCluster',
  t: 'shiftingPlatform',
  // Volcano signature hazards reuse existing colliders and launch physics.
  e: 'fire',
  j: 'bridge',
  k: 'spikes',
  l: 'bounceVent',
  m: 'bouncePortal',
  n: 'bounceIce',
  o: 'bounceCrystal',
  u: 'boulder',
  x: 'pit',
  y: 'cannon',
  z: 'catapult',
};
