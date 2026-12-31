import * as THREE from 'three';
import { cosmosDish } from './cosmos-catalog.js';

/**
 * Fast-food and sweets pickups. Each one is a little 3D model that spins and
 * bobs along the track. Collecting it pays coins and points, and most give a
 * short power-up so a food run feels different from a coin run.
 */
const BASE_FOODS = [
  { id: 'donut', name: 'Sprinkle Donut', coins: 40, points: 120, power: null, color: 0xff7ab8 },
  { id: 'burger', name: 'Cheese Burger', coins: 25, points: 160, power: { kind: 'shield', duration: 4 }, color: 0xd98b3a },
  { id: 'fries', name: 'Golden Fries', coins: 20, points: 110, power: { kind: 'magnet', duration: 4 }, color: 0xffd257 },
  { id: 'soda', name: 'Fizz Soda', coins: 25, points: 140, power: { kind: 'boost', duration: 3 }, color: 0x5fd7ff },
  { id: 'lollipop', name: 'Swirl Lollipop', coins: 30, points: 130, power: null, color: 0xff9fd6 },
  { id: 'gumdrop', name: 'Gumdrop Bounce', coins: 30, points: 150, power: { kind: 'spring', duration: 4 }, color: 0x8ff0a8 },
];
const COSMOS_COLORS={star:0xffd75e,moon:0xb39dff,crystal:0x8fe4f0,void:0x8068c8,frost:0xbdefff,ember:0xff8a5c,tide:0x5aa9e6,grove:0x8fd98f,storm:0x8bc8ff,prism:0xff9ec4};
const COSMOS_FOODS=Array.from({length:400},(_,index)=>{
 const dish=cosmosDish(index+1);
 const element=['star','moon','crystal','void','frost','ember','tide','grove','storm','prism'][(dish.galaxyId-1)%10];
 return {id:'cosmos-dish-'+String(dish.id).padStart(3,'0'),name:dish.name,coins:18+dish.potency*5,points:80+dish.potency*25,
  power:{kind:dish.effect,duration:dish.duration},color:COSMOS_COLORS[element]||0xff9ec4,dishId:dish.id,worldId:dish.worldId,galaxyId:dish.galaxyId};
});
export const FOODS=[...BASE_FOODS,...COSMOS_FOODS];
export const FOOD_BY_ID=Object.fromEntries(FOODS.map((f)=>[f.id,f]));

/** A pickup kind for a food item, e.g. 'food:burger'. */
export const foodKind = (id) => `food:${id}`;

/** The food item for a pickup kind, or null when the pickup is not a food. */
export const foodOf = (kind) => (typeof kind === 'string' && kind.startsWith('food:')
  ? FOOD_BY_ID[kind.slice(5)] || null
  : null);

const matCache = new Map();
function mat(color, extra = {}) {
  const key = `${color}|${JSON.stringify(extra)}`;
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.4, ...extra }));
  }
  return matCache.get(key);
}

/**
 * Build the 3D model for a food pickup. Shapes are simple primitives so one
 * pickup costs only a handful of meshes.
 */
export function buildFoodMesh(item, sparkleTex) {
  const group = new THREE.Group();
  const add = (geo, material, { s, p, r } = {}) => {
    const m = new THREE.Mesh(geo, material);
    if (s) m.scale.set(...s);
    if (p) m.position.set(...p);
    if (r) m.rotation.set(...r);
    group.add(m);
    return m;
  };
  const box = new THREE.BoxGeometry(1, 1, 1);
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 24);
  const sphere = new THREE.SphereGeometry(0.5, 16, 12);

  switch (item.id) {
    case 'donut': {
      const ring = new THREE.TorusGeometry(0.4, 0.2, 12, 24);
      add(ring, mat(0xd9a05b), { r: [Math.PI / 2, 0, 0] });
      add(new THREE.TorusGeometry(0.4, 0.13, 10, 24), mat(item.color, { roughness: 0.25 }), { r: [Math.PI / 2, 0, 0], p: [0, 0.05, 0] });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        add(box, mat([0xffffff, 0xffe066, 0x7ae0ff][i % 3]), {
          s: [0.08, 0.04, 0.02],
          p: [Math.cos(a) * 0.4, 0.13, Math.sin(a) * 0.4],
          r: [0, a, 0],
        });
      }
      break;
    }
    case 'burger': {
      add(cyl, mat(0xe8a24a), { s: [0.42, 0.14, 0.42], p: [0, 0.22, 0] });
      add(cyl, mat(0x7a3b1e), { s: [0.4, 0.12, 0.4], p: [0, 0.06, 0] });
      add(cyl, mat(0xffd34a, { roughness: 0.3 }), { s: [0.44, 0.04, 0.44], p: [0, 0.14, 0] });
      add(cyl, mat(0xe8a24a), { s: [0.42, 0.12, 0.42], p: [0, -0.06, 0] });
      break;
    }
    case 'fries': {
      add(new THREE.CylinderGeometry(0.2, 0.15, 0.4, 16, 1, true), mat(0xe03a3a), { p: [0, -0.05, 0] });
      for (let i = 0; i < 6; i++) {
        const x = (i - 2.5) * 0.09;
        add(box, mat(item.color), { s: [0.07, 0.5 + (i % 2) * 0.12, 0.07], p: [x, 0.3, (i % 2) * 0.05] });
      }
      break;
    }
    case 'soda': {
      add(cyl, mat(0xffffff, { roughness: 0.6 }), { s: [0.24, 0.5, 0.24], p: [0, 0, 0] });
      add(cyl, mat(item.color, { emissive: item.color, emissiveIntensity: 0.25 }), { s: [0.25, 0.22, 0.25], p: [0, -0.12, 0] });
      add(cyl, mat(0xff3b6b), { s: [0.27, 0.06, 0.27], p: [0, 0.28, 0] });
      add(box, mat(0xff3b6b), { s: [0.04, 0.4, 0.04], p: [0.1, 0.5, 0] , r: [0, 0, 0.25] });
      break;
    }
    case 'lollipop': {
      add(box, mat(0xffffff), { s: [0.06, 0.7, 0.06], p: [0, -0.2, 0] });
      const candy = add(cyl, mat(item.color, { emissive: item.color, emissiveIntensity: 0.2 }), { s: [0.42, 0.06, 0.42], p: [0, 0.2, 0], r: [Math.PI / 2, 0, 0] });
      candy.rotation.set(Math.PI / 2, 0, 0);
      add(new THREE.TorusGeometry(0.28, 0.035, 8, 20), mat(0xffffff), { p: [0, 0.2, 0.02] });
      break;
    }
    case 'gumdrop': {
      add(sphere, mat(item.color, { roughness: 0.2, emissive: item.color, emissiveIntensity: 0.22 }), { s: [0.5, 0.36, 0.5] });
      add(sphere, mat(0xffffff, { roughness: 0.15 }), { s: [0.12, 0.08, 0.12], p: [0.14, 0.14, 0.2] });
      break;
    }
    default:
      add(sphere, mat(item.color));
  }

  if (sparkleTex) {
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: sparkleTex,
      color: item.color,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    glow.scale.setScalar(1.6);
    group.add(glow);
  }
  return group;
}
