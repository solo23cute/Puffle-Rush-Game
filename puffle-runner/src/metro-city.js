import * as THREE from 'three';

/**
 * Sugar Metropolis: the candy city from Candy City Dash, built into the
 * dream track. Chocolate avenues with peppermint crossings, pink tiled
 * sidewalks, candy-cane lamps, lollipop traffic lights, four skyscraper styles
 * with lit window grids and billboards, and a far skyline of a monorail, a
 * Ferris wheel and a blimp.
 */

/** The realms that wear the city. */
export const METRO_REALMS = new Set(['sugarmetro', 'candyskyline', 'neonlollipop', 'donutdistrict']);
/** The realms that wear the animal critter theme of the same city. */
export const CRITTER_REALMS = new Set(['critterkingdom']);
/** The realms that wear the Sky City theme: a pastel candy city in the clouds. */
export const SKY_REALMS = new Set(['skycity']);

const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 14);
const SPHERE = new THREE.SphereGeometry(1, 12, 10);

/* ── canvas textures ─────────────────────────────────────────── */

function canvasTexture(w, h, draw, repeat) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (repeat) tex.repeat.set(repeat[0], repeat[1]);
  return tex;
}

function roadTex() {
  return canvasTexture(512, 512, (ctx) => {
    ctx.fillStyle = '#3d1c0e';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#4a2312';
    for (let y = 0; y < 512; y += 32) ctx.fillRect(0, y, 512, 2);
    // Peppermint-striped crossing at the top of the tile.
    for (let x = 24; x < 488; x += 32) {
      ctx.fillStyle = (x / 32) % 2 === 0 ? '#ffffff' : '#ff4d94';
      ctx.fillRect(x, 12, 28, 48);
    }
    // White frosting dashes between the lanes.
    ctx.fillStyle = '#fff5fa';
    for (const x of [174, 338]) {
      for (let y = 84; y < 512; y += 68) {
        ctx.beginPath();
        ctx.roundRect(x - 6, y, 12, 38, 6);
        ctx.fill();
      }
    }
    // Lemon-drop edge lines.
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(22, 0, 6, 512);
    ctx.fillRect(484, 0, 6, 512);
  }, [1, 10]);
}

// Sky City road: chocolate wafer with pink dashed lane dividers and a border
// of rainbow sprinkles, like the road in the Candy City Dash source.
function skyRoadTex() {
  return canvasTexture(512, 512, (ctx) => {
    ctx.fillStyle = '#5c2c16';
    ctx.fillRect(0, 0, 512, 512);
    // Wafer grid pressed into the chocolate.
    ctx.strokeStyle = '#4a210f';
    ctx.lineWidth = 4;
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
    }
    // Pink dashed lane dividers.
    ctx.fillStyle = '#ff9ecd';
    for (const x of [170, 342]) {
      for (let y = 8; y < 512; y += 64) {
        ctx.beginPath();
        ctx.roundRect(x - 6, y, 12, 36, 6);
        ctx.fill();
      }
    }
    // Rainbow sprinkle borders along both edges.
    const sprinkles = ['#ff4d94', '#ffd166', '#06d6a0', '#4cc9f0', '#ffffff'];
    for (const x of [10, 488]) {
      for (let y = 0, i = 0; y < 512; y += 32, i++) {
        ctx.fillStyle = sprinkles[(i + (x > 256 ? 2 : 0)) % sprinkles.length];
        ctx.beginPath();
        ctx.roundRect(x, y + 4, 14, 20, 7);
        ctx.fill();
      }
    }
  }, [1, 10]);
}

// Wafer grid for the Sky City candy buildings.
function skyWaferTex() {
  return canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = '#f6d7b0';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#d9a878';
    ctx.lineWidth = 6;
    for (let i = 0; i <= 128; i += 32) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke();
    }
    ctx.strokeStyle = '#b98355';
    ctx.lineWidth = 2;
    for (let i = 16; i <= 128; i += 32) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke();
    }
  });
}

function sidewalkTex() {
  return canvasTexture(256, 256, (ctx) => {
    for (let y = 0; y < 256; y += 64) {
      for (let x = 0; x < 256; x += 64) {
        ctx.fillStyle = ((x / 64) + (y / 64)) % 2 === 0 ? '#ffe5f1' : '#ffc2df';
        ctx.fillRect(x, y, 64, 64);
        ctx.strokeStyle = '#ff9ecd';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, 64, 64);
      }
    }
  }, [2, 28]);
}

function windowTex(base, lit, dark, cols, rows) {
  return canvasTexture(256, 512, (ctx) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 512);
    const padX = 14;
    const padY = 14;
    const cellW = (256 - padX * 2) / cols;
    const cellH = (512 - padY * 2) / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r * 7 + c * 13) % 5 !== 0 ? lit : dark;
        ctx.beginPath();
        ctx.roundRect(padX + c * cellW + 4, padY + r * cellH + 4, cellW - 8, cellH - 8, 5);
        ctx.fill();
      }
    }
  });
}

function billboardTex(text, bg, fg, border) {
  return canvasTexture(512, 192, (ctx) => {
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(8, 8, 496, 176, 24);
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = border;
    ctx.stroke();
    ctx.fillStyle = fg;
    ctx.font = 'bold 62px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 98);
  });
}

function caneTex() {
  return canvasTexture(256, 256, (ctx) => {
    const stripes = 10;
    const size = 256 / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#ff2a6d';
      ctx.fillRect(0, i * size, 256, size + 1);
    }
  });
}

function swirlTex(c2) {
  return canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 256);
    ctx.translate(128, 128);
    for (let i = 0; i < 8; i++) {
      ctx.rotate((Math.PI * 2) / 8);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let r = 0; r < 140; r += 5) ctx.lineTo(Math.cos(r * 0.035) * r, Math.sin(r * 0.035) * r);
      for (let r = 140; r >= 0; r -= 5) ctx.lineTo(Math.cos(r * 0.035 + 0.38) * r, Math.sin(r * 0.035 + 0.38) * r);
      ctx.closePath();
      ctx.fillStyle = c2;
      ctx.fill();
    }
  });
}

let cache = null;
/** Every texture and shared material the city uses, built once on first use. */
function assets() {
  if (cache) return cache;
  const tex = {
    road: roadTex(),
    skyRoad: skyRoadTex(),
    skyWafer: skyWaferTex(),
    sidewalk: sidewalkTex(),
    cane: caneTex(),
    winWafer: windowTex('#c96a3b', '#fff3b0', '#6f3216', 5, 14),
    winBerry: windowTex('#8338ec', '#ffbe0b', '#3a0ca3', 6, 16),
    winMint: windowTex('#0096c7', '#e0fbfc', '#023e8a', 6, 15),
    winPink: windowTex('#d90429', '#ffd166', '#6a040f', 5, 12),
    swirls: [swirlTex('#ff3b7f'), swirlTex('#06d6a0'), swirlTex('#4cc9f0')],
    billboards: [
      billboardTex('SUGAR CORP', '#2b0938', '#ff70a6', '#ffd166'),
      billboardTex('FIZZ SODA', '#03045e', '#4cc9f0', '#06d6a0'),
      billboardTex('CHOCO TOWER', '#3d1c0e', '#ffd166', '#ff4d94'),
      billboardTex('GUMMY PLAZA', '#590d22', '#fff0f3', '#ff85a1'),
    ],
    critterBillboards: [
      billboardTex('BUNNY BAKERY', '#2b0938', '#ff70a6', '#ffd166'),
      billboardTex('KITTY CREAMERY', '#03045e', '#4cc9f0', '#06d6a0'),
      billboardTex('PANDA PASTRY', '#3d1c0e', '#ffd166', '#ff4d94'),
      billboardTex('FOXY FUDGE', '#590d22', '#fff0f3', '#ff85a1'),
    ],
  };
  const std = (opts) => new THREE.MeshStandardMaterial({ roughness: 0.35, ...opts });
  cache = {
    tex,
    cane: std({ map: tex.cane, roughness: 0.25 }),
    cream: std({ color: '#fff0f6', roughness: 0.3 }),
    white: std({ color: '#ffffff', roughness: 0.2 }),
    pink: std({ color: '#ff70a6', roughness: 0.3 }),
    dark: std({ color: '#4a2312', roughness: 0.4 }),
    housing: std({ color: '#2b0938', roughness: 0.3 }),
    glass: std({ color: '#4cc9f0', transparent: true, opacity: 0.55, roughness: 0.1 }),
    benchWhite: std({ color: '#ffffff', roughness: 0.3 }),
    lampBulb: std({ color: '#fff3b0', emissive: '#ffb703', emissiveIntensity: 0.95, roughness: 0.1 }),
    lights: ['#ff2a6d', '#ffd166', '#06d6a0'].map((col) => std({ color: col, emissive: col, emissiveIntensity: 0.2 })),
    billboardMats: tex.billboards.map((map) => std({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.45 })),
    critterBillMats: tex.critterBillboards.map((map) => std({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.45 })),
    earPink: std({ color: '#ff70a6', roughness: 0.2 }),
    bearGold: std({ color: '#ffbe0b', emissive: '#ff9f1c', emissiveIntensity: 0.25 }),
    trunk: std({ map: tex.wafer, roughness: 0.45 }),
    canopy: ['#ff85a1', '#72efdd', '#ffbe0b', '#c77dff'].map((color) => std({ color, roughness: 0.35 })),
    frog: std({ color: '#06d6a0', roughness: 0.2 }),
    bunny: std({ color: '#ff9ecd', roughness: 0.2 }),
    ink: std({ color: '#1f1118', roughness: 0.1 }),
    eyeWhite: std({ color: '#ffffff' }),
    wafer: std({ map: tex.winWafer, roughness: 0.4 }),
    waferBars: std({ map: tex.wafer, roughness: 0.45 }),
    swirlMats: tex.swirls.map((map) => std({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.25 })),
    skyBody: ['#ffb3c6', '#bde0fe', '#ffc8dd', '#cdb4db', '#ffd166'].map((color) =>
      std({ color, map: tex.skyWafer, roughness: 0.5 })),
    skyRoof: std({ color: '#fffafc', roughness: 0.35 }),
    skyCherry: std({ color: '#ff2a55', roughness: 0.18, emissive: '#7a0a20', emissiveIntensity: 0.25 }),
    skyCloudWhite: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, metalness: 0 }),
    skyCloudPink: new THREE.MeshStandardMaterial({ color: '#ffe0f0', roughness: 0.95, metalness: 0 }),
  };
  return cache;
}

/** The road texture for the deck of a city realm. */
export function metroRoadTexture() {
  return assets().tex.road;
}

/** The sidewalk texture, for the deck's cream edges. */
export function metroSidewalkTexture() {
  return assets().tex.sidewalk;
}

/** A critter billboard picture, for the overhead highway sign hazard. */
export function critterBillboardTexture(index = 0) {
  const list = assets().tex.critterBillboards;
  return list[((index % list.length) + list.length) % list.length];
}

/** The chocolate wafer road texture for Sky City. */
export function skyRoadTexture() {
  return assets().tex.skyRoad;
}

/** The blue swirl texture for the Sky City jawbreaker hazard. */
export function skySwirlTexture() {
  return assets().tex.swirls[2];
}

/** Marks an object so the animation loop can spin it. */
const spinnable = (o) => {
  o.userData.spin = true;
  return o;
};

const mesh = (geo, mat, parent, x, y, z, sx = 1, sy = 1, sz = 1) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  parent.add(m);
  return m;
};

/* ── buildings ───────────────────────────────────────────────── */

function skyscraper(a, width, depth, height, background, sideSign, critter = false) {
  const g = new THREE.Group();
  const style = Math.floor(Math.random() * 4);
  if (style === 0) {
    // Wafer-bar high-rise with lit windows, a frosting crown and a candy spire.
    mesh(BOX, a.wafer, g, 0, height / 2, 0, width, height, depth);
    mesh(BOX, a.cream, g, 0, height + 0.4, 0, width + 0.4, 0.8, depth + 0.4);
    if (critter) {
      // Giant candy-striped cat or fox ears on the roof.
      for (const ez of [-width * 0.28, width * 0.28]) {
        mesh(new THREE.ConeGeometry(1.1, 3.2, 4), a.cane, g, 0, height + 2.2, ez, 1, 1, 1);
      }
    } else {
      mesh(new THREE.CylinderGeometry(0.08, 0.3, 1, 8), a.cane, g, 0, height + 2.8, 0, 1, 4.5, 1);
    }
    if (!background && Math.random() > 0.35) {
      const mats = critter ? a.critterBillMats : a.billboardMats;
      const bb = mats[Math.floor(Math.random() * mats.length)];
      mesh(BOX, bb, g, -sideSign * (width / 2 + 0.2), height * 0.58, 0, 0.35, 2.2, 4.4);
    }
  } else if (style === 1) {
    // Stacked macaron tiers with whipped balconies.
    const tiers = 3;
    let y = 0;
    const maps = [a.tex.winPink, a.tex.winBerry, a.tex.winMint];
    for (let t = 0; t < tiers; t++) {
      const scale = 1 - t * 0.2;
      const th = (height / tiers) * (t === 0 ? 1.2 : 0.9);
      const r = width * 0.58 * scale;
      const tierMat = new THREE.MeshStandardMaterial({ map: maps[t], roughness: 0.35 });
      mesh(CYL, tierMat, g, 0, y + th / 2, 0, r, th, r);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.28, 10, 24), a.cream);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = y + th;
      g.add(ring);
      y += th;
    }
    if (critter) {
      // A giant golden gummy bear on the top tier, with round ears.
      mesh(SPHERE, a.bearGold, g, 0, y + 1.3, 0, 1.4, 1.4, 1.4);
      for (const ez of [-0.95, 0.95]) mesh(SPHERE, a.bearGold, g, 0, y + 2.45, ez, 0.55, 0.55, 0.55);
    }
  } else if (style === 2) {
    // Soda-pop glass: a glowing core inside a translucent jelly shell.
    const cols = ['#4cc9f0', '#f72585', '#7209b7', '#06d6a0'];
    const col = cols[Math.floor(Math.random() * cols.length)];
    mesh(BOX, new THREE.MeshStandardMaterial({ map: a.tex.winMint, emissive: col, emissiveIntensity: 0.35 }), g, 0, height / 2, 0, width * 0.72, height * 0.96, depth * 0.72);
    mesh(BOX, new THREE.MeshStandardMaterial({ color: col, transparent: true, opacity: 0.42, roughness: 0.1, metalness: 0.1 }), g, 0, height / 2, 0, width, height, depth);
  } else {
    // Art-deco peppermint tower with a spinning lollipop sign on the roof.
    mesh(BOX, new THREE.MeshStandardMaterial({ map: a.tex.winBerry, roughness: 0.35 }), g, 0, height / 2, 0, width, height, depth);
    mesh(BOX, a.pink, g, 0, height + 1.1, 0, width * 0.65, 2.2, depth * 0.65);
    const sign = spinnable(new THREE.Group());
    sign.position.y = height + 4.2;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.45, 20), a.swirlMats[Math.floor(Math.random() * a.swirlMats.length)]);
    disc.rotation.x = Math.PI / 2;
    sign.add(disc);
    g.add(sign);
  }
  return g;
}

function streetLamp(a, sideSign, critter = false) {
  const g = new THREE.Group();
  mesh(CYL, a.cane, g, 0, 2.6, 0, 0.13, 5.2, 0.13);
  mesh(CYL, a.white, g, -sideSign * 0.55, 5.1, 0, 0.08, 1.3, 0.08).rotation.z = Math.PI / 2;
  mesh(SPHERE, a.lampBulb, g, -sideSign * 1.1, 4.95, 0, 0.32, 0.32, 0.32);
  if (critter) {
    // Bunny ears on the lamp shade.
    for (const ez of [-0.18, 0.18]) mesh(new THREE.ConeGeometry(0.1, 0.28, 8), a.earPink, g, -sideSign * 1.1, 5.32, ez);
  }
  return g;
}

function trafficLight(a, sideSign, critter = false) {
  const g = new THREE.Group();
  mesh(CYL, a.dark, g, 0, 2.4, 0, 0.13, 4.8, 0.13);
  mesh(BOX, a.housing, g, -sideSign * 0.35, 4.3, 0, 0.55, 1.55, 0.55);
  a.lights.forEach((mat, i) => {
    mesh(SPHERE, mat, g, -sideSign * 0.35, 4.75 - i * 0.45, 0.25, 0.18, 0.18, 0.18);
  });
  if (critter) {
    // Bear ears on the housing.
    for (const ez of [-0.2, 0.2]) mesh(SPHERE, a.earPink, g, -sideSign * 0.35, 5.12, ez, 0.16, 0.16, 0.16);
  }
  return g;
}

function streetProp(a, sideSign) {
  const g = new THREE.Group();
  if (Math.random() > 0.4) {
    // A candy-striped fire hydrant.
    mesh(CYL, a.cane, g, 0, 0.42, 0, 0.24, 0.85, 0.24);
    mesh(SPHERE, a.pink, g, 0, 0.85, 0, 0.23, 0.23, 0.23);
  } else {
    // A marshmallow bus stop with a glass back wall.
    mesh(BOX, a.glass, g, sideSign * 0.6, 1.3, 0, 0.25, 2.6, 3.2);
    mesh(BOX, a.pink, g, sideSign * 0.1, 2.65, 0, 1.6, 0.3, 3.5);
    mesh(BOX, a.benchWhite, g, sideSign * 0.25, 0.25, 0, 0.65, 0.45, 2.4);
  }
  return g;
}

/** A sidewalk critter: a cotton-candy tree, a hopping frog or bunny, or a cafe. */
function critterStreetProp(a, sideSign) {
  const g = new THREE.Group();
  const pick = Math.random();
  if (pick < 0.38) {
    mesh(new THREE.CylinderGeometry(0.28, 0.38, 2.2, 10), a.trunk, g, 0, 1.1, 0);
    const puffs = a.canopy[Math.floor(Math.random() * a.canopy.length)];
    mesh(SPHERE, puffs, g, 0, 2.85, 0, 1.15, 1.15, 1.15);
    mesh(SPHERE, puffs, g, 0.3, 3.65, 0.2, 0.75, 0.75, 0.75);
  } else if (pick < 0.72) {
    // A hopper: the body sits on its own group so the loop can bounce it.
    const hopper = new THREE.Group();
    const isFrog = Math.random() > 0.5;
    mesh(SPHERE, isFrog ? a.frog : a.bunny, hopper, 0, 0.55, 0, 0.55, 0.55, 0.55);
    if (isFrog) {
      for (const ex of [-0.24, 0.24]) {
        mesh(SPHERE, a.eyeWhite, hopper, ex, 1.05, 0.22, 0.18, 0.18, 0.18);
        mesh(SPHERE, a.ink, hopper, ex, 1.08, 0.36, 0.09, 0.09, 0.09);
      }
    } else {
      for (const ex of [-0.2, 0.2]) mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.75, 10), a.bunny, hopper, ex, 1.32, 0);
    }
    hopper.userData.hop = true;
    hopper.userData.phase = Math.random() * Math.PI * 2;
    hopper.rotation.y = -sideSign * (Math.PI / 2);
    g.add(hopper);
  } else {
    return streetProp(a, sideSign);
  }
  return g;
}

/** A Sky City lollipop tree: a white stick with a big swirl candy disc. */
function lollipopTree(a) {
  const g = new THREE.Group();
  mesh(CYL, a.white, g, 0, 1.9, 0, 0.13, 3.8, 0.13);
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(1.25, 1.25, 0.42, 20),
    a.swirlMats[Math.floor(Math.random() * a.swirlMats.length)]
  );
  disc.rotation.x = Math.PI / 2;
  disc.position.y = 4.0;
  disc.castShadow = true;
  g.add(disc);
  return g;
}

/** A Sky City candy building: pastel wafer box, whipped-cream cone roof, cherry. */
function skyBuilding(a, width, depth, height) {
  const g = new THREE.Group();
  const bodyMat = a.skyBody[Math.floor(Math.random() * a.skyBody.length)];
  mesh(BOX, bodyMat, g, 0, height / 2, 0, width, height, depth);
  // White cream band under the roof.
  mesh(BOX, a.skyRoof, g, 0, height + 0.18, 0, width + 0.28, 0.36, depth + 0.28);
  // Whipped-cream cone roof.
  const roof = mesh(new THREE.ConeGeometry(1, 1, 4), a.skyRoof, g, 0, height + 1.45, 0, width * 0.78, 2.4, depth * 0.78);
  roof.rotation.y = Math.PI / 4;
  // Cherry on top.
  mesh(SPHERE, a.skyCherry, g, 0, height + 2.85, 0, 0.42, 0.42, 0.42);
  return g;
}

/** A floating cotton-candy cloud made of soft white and pink puffs. */
function cottonCloud(a, scale = 1) {
  const g = new THREE.Group();
  const puffs = [
    [0, 0, 0, 1.7], [1.4, -0.15, 0, 1.2], [-1.4, -0.15, 0, 1.2],
    [0.75, 0.65, 0.1, 1.1], [-0.75, 0.55, -0.1, 1.0],
  ];
  puffs.forEach(([px, py, pz, r], i) => {
    mesh(SPHERE, i % 2 ? a.skyCloudPink : a.skyCloudWhite, g, px, py, pz, r, r * 0.85, r);
  });
  g.scale.setScalar(scale);
  return g;
}

/**
 * The city block for one track piece: lamps, lights and street props along
 * the sidewalks, front-row towers and a background skyline behind them.
 * `road` is the half width of the road, so the city sits outside it.
 */
/**
 * A large, readable roadside realm landmark. These sculptural candy signs
 * break up the repeating street furniture and give each stretch a memorable
 * silhouette without intruding on the playable road.
 */
function realmLandmark(theme, variant = 0) {
  const group = new THREE.Group();
  const palettes = theme === 'sky'
    ? [0xff8fc8, 0x8fe6ff, 0xffe37a, 0xc4a8ff]
    : theme === 'critter'
      ? [0x72d66b, 0xffa34d, 0x73d8c5, 0xffd166]
      : [0xff4d94, 0x43e8ff, 0xffd166, 0xb78cff];
  const color = palettes[variant % palettes.length];
  const trim = new THREE.MeshStandardMaterial({
    color, roughness: 0.24, metalness: 0.08,
    emissive: color, emissiveIntensity: 0.28,
  });
  const cream = new THREE.MeshStandardMaterial({ color: 0xfff3df, roughness: 0.42, clearcoat: 0.65 });
  const postGeo = new THREE.CylinderGeometry(0.32, 0.48, 6.4, 12);
  for (const x of [-2.8, 2.8]) {
    const post = new THREE.Mesh(postGeo, cream);
    post.position.set(x, 3.2, 0);
    group.add(post);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), trim);
    cap.position.set(x, 6.5, 0);
    group.add(cap);
  }
  const arch = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.34, 12, 48, Math.PI), trim);
  arch.position.y = 5.8;
  group.add(arch);
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(3.1, 1.2, 0.42), cream);
  plaque.position.set(0, 4.9, 0.12);
  group.add(plaque);
  const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 1), trim);
  jewel.position.set(0, 7.25, 0);
  group.add(jewel);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.45, 0.52, 16), cream);
  base.position.y = 0.26;
  group.add(base);
  return group;
}

export function buildMetroTemplate(len, road, pieceIndex = 0, theme = 'city') {
  const critter = theme === 'critter';
  const a = assets();
  const root = new THREE.Group();
  const half = len / 2;
  if (theme === 'sky') {
    // Sky City: lollipop trees and cotton-candy clouds on the sidewalks,
    // pastel wafer buildings with cream cone roofs, and clouds in the air.
    for (const side of [-1, 1]) {
      let i = 0;
      for (let z = -half + 3 + (pieceIndex % 2) * 2; z < half - 2; z += 12, i++) {
        const tree = lollipopTree(a);
        tree.position.set(side * (road + 1.15), 0.28, z);
        root.add(tree);
        if (i % 2 === 0) {
          const cloud = cottonCloud(a, 0.55);
          cloud.position.set(side * (road + 2.5), 0.7, z - 4);
          root.add(cloud);
        }
        const front = skyBuilding(a, 4.2 + Math.random() * 1.8, 4.2 + Math.random() * 1.8, 8 + Math.random() * 8);
        front.position.set(side * (road + 6.5), 0, z);
        root.add(front);
        const back = skyBuilding(a, 5.4 + Math.random() * 2.4, 5.4 + Math.random() * 2.4, 16 + Math.random() * 14);
        back.position.set(side * (road + 13 + Math.random() * 3), 0, z - 6);
        root.add(back);
        if (i % 2 === 0) {
          const cloud = cottonCloud(a, 1.6 + Math.random() * 1.0);
          cloud.position.set(side * (road + 8 + Math.random() * 8), 12 + Math.random() * 8, z - 2);
          root.add(cloud);
        }
      }
    }
    // Sky City gets its own floating confection landmark on alternating pieces.
    if (pieceIndex % 2 === 0) {
      for (const side of [-1, 1]) {
        const landmark = realmLandmark(theme, Math.floor(pieceIndex / 2) + (side > 0 ? 1 : 0));
        landmark.position.set(side * (road + 17.5), 0, -half + 10 + (pieceIndex % 3) * 4);
        landmark.scale.setScalar(0.92);
        root.add(landmark);
      }
    }
    return root;
  }
  for (const side of [-1, 1]) {
    // Alternate a large signature sculpture along the outer skyline. The
    // offset changes by piece so successive sections feel deliberately staged.
    if (pieceIndex % 2 === 0) {
      const landmark = realmLandmark(theme, Math.floor(pieceIndex / 2) + (side > 0 ? 1 : 0));
      landmark.position.set(side * (road + 17.5), 0, -half + 10 + (pieceIndex % 3) * 4);
      landmark.scale.setScalar(theme === 'critter' ? 1.12 : 1);
      root.add(landmark);
    }
    let i = 0;
    for (let z = -half + 3 + (pieceIndex % 2) * 2; z < half - 2; z += 12, i++) {
      const lamp = streetLamp(a, side, critter);
      lamp.position.set(side * (road + 0.9), 0.28, z);
      root.add(lamp);

      const at = i % 3 === 0
        ? trafficLight(a, side, critter)
        : critter ? critterStreetProp(a, side) : streetProp(a, side);
      at.position.set(side * (road + 2.2), 0.28, z - 3);
      root.add(at);

      const front = skyscraper(a, 5.4 + Math.random() * 2.4, 5.4 + Math.random() * 2.4, 16 + Math.random() * 22, false, side, critter);
      front.position.set(side * (road + 6.5), 0, z);
      root.add(front);

      const back = skyscraper(a, 6.5 + Math.random() * 3.5, 6.5 + Math.random() * 3.5, 28 + Math.random() * 26, true, side, critter);
      back.position.set(side * (road + 13 + Math.random() * 3), 0, z - 6);
      root.add(back);
    }
  }
  return root;
}

/* ── animation ───────────────────────────────────────────────── */

/** Cycles the lollipop traffic lights. Every light shares these three materials. */
export function updateMetro(t) {
  if (!cache) return;
  const active = Math.floor(t * 0.8) % 3;
  cache.lights.forEach((mat, i) => {
    mat.emissiveIntensity = i === active ? 1.1 : 0.15;
  });
}

/* ── far skyline ─────────────────────────────────────────────── */

/**
 * The far skyline: a candy monorail on a wafer beam, a peppermint Ferris
 * wheel and a marshmallow blimp. Returns the group and its per-frame update.
 */
export function buildMetroSky() {
  const a = assets();
  const group = new THREE.Group();

  const monorail = new THREE.Group();
  monorail.position.set(0, 0, -90);
  mesh(BOX, a.cream, monorail, 0, 10.5, 0, 90, 1.4, 2.4);
  mesh(BOX, a.cane, monorail, 0, 10.5, 0, 90, 0.4, 2.55);
  for (const px of [-11.5, 11.5]) mesh(CYL, a.wafer, monorail, px, 5.25, 0, 1.7, 10.5, 1.7);
  const train = new THREE.Group();
  for (let c = 0; c < 4; c++) {
    mesh(BOX, new THREE.MeshStandardMaterial({ color: c % 2 === 0 ? '#ff2a7a' : '#4cc9f0', roughness: 0.2 }), train, c * 4.8 - 7.2, 12, 0, 4.4, 1.65, 1.9);
    mesh(BOX, new THREE.MeshStandardMaterial({ color: '#fff3b0', emissive: '#ffd166', emissiveIntensity: 0.6 }), train, c * 4.8 - 7.2, 12.2, 0, 3.6, 0.65, 1.98);
  }
  monorail.add(train);
  group.add(monorail);

  const ferris = new THREE.Group();
  ferris.position.set(22, 26, -165);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(24, 0.75, 12, 36), new THREE.MeshStandardMaterial({ color: '#ff4d94', emissive: '#ff2a7a', emissiveIntensity: 0.35 }));
  ferris.add(rim);
  for (let s = 0; s < 12; s++) {
    const angle = (s / 12) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 48, 6), a.white);
    spoke.rotation.z = angle;
    ferris.add(spoke);
    const cabin = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 10), new THREE.MeshStandardMaterial({ color: s % 2 === 0 ? '#ffd166' : '#4cc9f0', emissive: '#ffffff', emissiveIntensity: 0.2 }));
    cabin.position.set(Math.cos(angle) * 24, Math.sin(angle) * 24, 0);
    ferris.add(cabin);
  }
  group.add(ferris);

  const blimp = new THREE.Group();
  blimp.position.set(-28, 34, -125);
  const body = new THREE.Mesh(new THREE.SphereGeometry(4.2, 20, 16), a.cream);
  body.scale.set(2.4, 0.95, 0.95);
  blimp.add(body);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(4.05, 4.05, 3.6, 20, 1, true), new THREE.MeshStandardMaterial({ map: a.tex.cane, side: THREE.DoubleSide }));
  stripe.rotation.z = Math.PI / 2;
  blimp.add(stripe);
  const gondola = new THREE.Mesh(BOX, new THREE.MeshStandardMaterial({ color: '#ff2a7a', emissive: '#ff2a7a', emissiveIntensity: 0.3 }));
  gondola.scale.set(4.2, 1.1, 1.4);
  gondola.position.y = -4.2;
  blimp.add(gondola);
  group.add(blimp);

  const update = (time) => {
    ferris.rotation.z = time * 0.15;
    blimp.position.x = ((time * 2.2) % 96) - 48;
    blimp.position.y = 34 + Math.sin(time * 1.2) * 1.2;
    train.position.x = Math.sin(time * 0.55) * 26;
  };
  return { group, update };
}

/**
 * The Candy Critter Kingdom meadow sky: a soft blue-pink sky with a pale sun,
 * drifting white and pink cotton-candy clouds and low green hills on the
 * horizon, like the meadow in the source file.
 */
export function buildCritterSky() {
  const group = new THREE.Group();
  const flat = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, fog: false, toneMapped: false, ...extra });
  const white = flat('#ffffff');
  const pink = flat('#ffe0f0');
  const hillMats = [flat('#8be8a4'), flat('#6ed68e')];

  // Pale meadow sun with a soft halo.
  const sunMat = flat('#fff2b8');
  const sun = new THREE.Mesh(new THREE.SphereGeometry(9, 20, 16), sunMat);
  sun.position.set(44, 56, -158);
  group.add(sun);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(13, 20, 16), flat('#fff2b8', { transparent: true, opacity: 0.22, depthWrite: false }));
  halo.position.copy(sun.position);
  group.add(halo);

  // Low rolling meadow hills along the horizon.
  for (const [x, y, z, w, h, mi] of [[-64, -2, -152, 30, 12, 0], [-18, -1, -158, 34, 15, 1], [30, 2, -155, 32, 13, 0], [72, 0, -150, 28, 10, 1]]) {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), hillMats[mi]);
    hill.scale.set(w, h, w * 0.55);
    hill.position.set(x, y, z);
    group.add(hill);
  }

  // Cotton-candy clouds drifting across the meadow.
  const clouds = [];
  const puffs = [[0, 0, 0, 1.8], [1.5, -0.2, 0, 1.3], [-1.5, -0.2, 0, 1.3], [0.8, 0.7, 0, 1.2], [-0.8, 0.6, 0, 1.1]];
  for (let i = 0; i < 18; i++) {
    const cloud = new THREE.Group();
    const mat = i % 2 ? white : pink;
    for (const [px, py, pz, r] of puffs) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
      puff.position.set(px, py, pz);
      cloud.add(puff);
    }
    cloud.scale.setScalar(1.4 + (i % 4) * 0.45);
    const x = -88 + (i * 53) % 176;
    const y = 22 + (i % 5) * 4.5;
    const z = -125 - (i % 6) * 14 - (i % 3) * 8;
    cloud.position.set(x, y, z);
    group.add(cloud);
    clouds.push({ cloud, x, y, phase: i * 1.3, speed: 1.2 + (i % 3) * 0.5 });
  }

  const update = (time) => {
    for (const c of clouds) {
      c.cloud.position.x = ((((c.x + time * c.speed + 90) % 180) + 180) % 180) - 90;
      c.cloud.position.y = c.y + Math.sin(time * 0.5 + c.phase) * 0.5;
    }
    halo.scale.setScalar(1 + Math.sin(time * 1.1) * 0.04);
  };
  return { group, update };
}

/**
 * The Sky City sky: a soft pink sky full of drifting white and pink
 * cotton-candy clouds, like the sky in the Candy City Dash source.
 */
export function buildSkyCitySky() {
  const group = new THREE.Group();
  const flat = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, fog: false, toneMapped: false, ...extra });
  const white = flat('#ffffff');
  const pink = flat('#ffe0f0');
  const clouds = [];
  const puffs = [[0, 0, 0, 1.8], [1.5, -0.2, 0, 1.3], [-1.5, -0.2, 0, 1.3], [0.8, 0.7, 0, 1.2], [-0.8, 0.6, 0, 1.1]];
  for (let i = 0; i < 20; i++) {
    const cloud = new THREE.Group();
    const mat = i % 2 ? white : pink;
    for (const [px, py, pz, r] of puffs) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
      puff.position.set(px, py, pz);
      cloud.add(puff);
    }
    cloud.scale.setScalar(1.5 + (i % 4) * 0.55);
    const x = -90 + (i * 47) % 180;
    const y = 16 + (i % 6) * 5;
    const z = -105 - (i % 7) * 12;
    cloud.position.set(x, y, z);
    group.add(cloud);
    clouds.push({ cloud, x, y, phase: i * 1.3, speed: 1.0 + (i % 3) * 0.45 });
  }
  const update = (time) => {
    for (const c of clouds) {
      c.cloud.position.x = ((((c.x + time * c.speed + 95) % 190) + 190) % 190) - 95;
      c.cloud.position.y = c.y + Math.sin(time * 0.5 + c.phase) * 0.6;
    }
  };
  return { group, update };
}
