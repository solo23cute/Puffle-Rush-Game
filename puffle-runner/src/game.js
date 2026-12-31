import { boardDesignTexture } from './board-art.js';
import { biomeRollingSkillForBiome } from './biome-rolling-skill.js';
import { foodOf } from './foods.js';
import * as THREE from 'three';
import {
  BIOMES,
  CAPS,
  CAP_BY_ID,
  POWERUPS,
  WEATHERS,
  capForRealm,
  getSpecies,
  getTrail,
  ABILITY_IDS,
  getBoard,
  rollWild,
  stageForXp,
} from './catalog.js';
import { buildPuffle, disposePuffle, animatePuffle } from './puffle.js';
import { petSpinPose, advancePetSpin, unwindPetSpin } from './pet-spin.js';
import { softCircleTexture } from './shapes.js';
import { LANE_W, TRACK_HALF, slideStripeTexture } from './world.js';
import { laneCameraScale } from './lane-layout.js';
import { FEVER, Fever } from './fever.js';
import { stageForRealm, isStageRealm, nextStage } from './stages.js';
import { choosePortalAdventure } from './portal-adventure.js';
import { entryLaunchStyle } from './entry-launch.js';
import { ziplineCableLift } from './zipline-route.js';
import { GroundTrail } from './ground-trail.js';
import { RUSH_MODE } from './rush-features.js';
import { cosmosBiome } from './cosmos-catalog.js';

/* What each thing smacks you with when you bump into it. Pure cosmetics: the
 * splats never hurt, they just cover the screen for a moment. */
const SPLAT_MATERIALS = {
  water: [0x8fe8ff, 0xd8f6ff, 0x5fd8e8],
  rock: [0x9a8f84, 0xd8d0c6, 0x6f655c],
  grass: [0x6fd06a, 0xc6ff8f, 0x8fb04a],
  leaves: [0x8fbf4a, 0xffd36e, 0xd95a22],
  sticks: [0x8a6544, 0xc99a6a, 0x5f442c],
  candy: [0xff8fc2, 0xffe27a, 0x8fe8ff],
  chocolate: [0x6b3a26, 0xd9a479, 0x8a4a2a],
  lava: [0xff6a2a, 0xffd36e, 0xa83410],
  stars: [0xfff3a8, 0xffffff, 0xffd34a],
  snow: [0xffffff, 0xdff4ff, 0xc6ecff],
  food: [0xd9a060, 0xffe0b0, 0xa8603a],
};

/* Runner tuning: one jump, snappy lanes, speed that creeps up with distance. */
const GRAVITY = 27;
const BASE_SPEED = 10.4;
// Height the zip cable hangs above whatever the trail is doing under it.
const ZIP_HEIGHT = 3.3;
/* Treehouse ride tube: how clear it is, and where its short window sits. */
const SLIDE_TUBE_OPACITY = 0.52;
const SLIDE_GLOW_OPACITY = 0.16;
const SLIDE_TUBE_LEAD = 0.3; // seconds ahead of the rider the tube starts
const SLIDE_TUBE_WINDOW = 0.7; // seconds of slide drawn ahead of the rider
const SLIDE_TUBE_FADE = 0.55; // last seconds of the ride where it fades out
// Levels where the Puffle balls up and burns rubber the whole way.
const ROLL_LEVELS = new Set(['neon', 'galaxy', 'radioactive', 'desert']);

/* Every realm has its own native Puffle: a colour it lends you and one small
 * knack, so each level asks for a slightly different way of moving. */
const REALM_PUFFLES = {
  candy: { name: 'Sugar Puffle', tint: 0xff9ecf, speed: 1.04, roll: 1.2 },
  sugarcloud: { name: 'Cloud Puffle', tint: 0xffd6f2, jump: 1.14, roll: 1.05 },
  prismatica: { name: 'Prism Puffle', tint: 0xc58aff, speed: 1.05, jump: 1.08 },
  spectrum: { name: 'Spectrum Puffle', tint: 0xffa8e0, jump: 1.12, roll: 1.06 },
  opalmoon: { name: 'Opal Puffle', tint: 0xc6f6ff, speed: 1.04, jump: 1.1 },
  lullaby: { name: 'Lullaby Puffle', tint: 0xd8ccff, jump: 1.13, roll: 1.04 },
  toybox: { name: 'Toy Puffle', tint: 0xffc46e, jump: 1.12, speed: 1.03 },
  pastelcloudway: { name: 'Cloudway Puffle', tint: 0xd8d0ff, jump: 1.12 },
  berryswirl: { name: 'Berry Puffle', tint: 0xffa8c0, speed: 1.04, roll: 1.05 },
  starlightcrochet: { name: 'Crochet Puffle', tint: 0xe8dcff, jump: 1.14 },
  sugarrush: { name: 'Rush Puffle', tint: 0x8ff8e8, speed: 1.07 },
  bubblegumbayou: { name: 'Bayou Puffle', tint: 0xffb0e0, jump: 1.12, roll: 1.05 },
  neonnectar: { name: 'Nectar Puffle', tint: 0xb4ff7a, speed: 1.05, jump: 1.08 },
  opaltundra: { name: 'Tundra Puffle', tint: 0xcff0ff, jump: 1.14 },
  cinnamonspire: { name: 'Spice Puffle', tint: 0xffb87a, speed: 1.06 },
  lagoonlace: { name: 'Lagoon Puffle', tint: 0xa8fff0, jump: 1.12, roll: 1.04 },
  peachparfait: { name: 'Parfait Puffle', tint: 0xffc8a8, speed: 1.04, jump: 1.08 },
  mintmeridian: { name: 'Mint Puffle', tint: 0xb8ffe0, jump: 1.14 },
  violetvortex: { name: 'Vortex Puffle', tint: 0xc8a8ff, speed: 1.07, jump: 1.06 },
  rosereef: { name: 'Coral Puffle', tint: 0xffb0c8, jump: 1.1, roll: 1.04 },
  lemonlane: { name: 'Lemon Puffle', tint: 0xfff0a0, speed: 1.05, jump: 1.08 },
  frostfern: { name: 'Frost Fern Puffle', tint: 0xc0f6ff, jump: 1.14 },
  amberautumn: { name: 'Amber Puffle', tint: 0xffc070, speed: 1.06, roll: 1.05 },
  pearlpier: { name: 'Pearl Puffle', tint: 0xe8ffff, speed: 1.07, jump: 1.08 },
  glitterswirl: { name: 'Glitter Puffle', tint: 0xffb0e8, speed: 1.06, roll: 1.05 },
  iridescent: { name: 'Ribbon Puffle', tint: 0xc6f0ff, speed: 1.04, jump: 1.12 },
  candymoon: { name: 'Moon Puffle', tint: 0xffc0e8, jump: 1.14 },
  candyfloss: { name: 'Floss Puffle', tint: 0xd8c8ff, speed: 1.05, jump: 1.08 },
  starglitter: { name: 'Starglitter Puffle', tint: 0xffb8ec, speed: 1.05, jump: 1.1 },
  gummystars: { name: 'Gummy Star Puffle', tint: 0xc8b8ff, jump: 1.12, roll: 1.04 },
  fruitparade: { name: 'Fruit Puffle', tint: 0xffc8d8, speed: 1.04, roll: 1.06 },
  woolcosmos: { name: 'Wool Puffle', tint: 0xffe0b0, jump: 1.14 },
  mallowswirl: { name: 'Mallow Puffle', tint: 0xffb8e0, jump: 1.1, roll: 1.04 },
  creamrainbow: { name: 'Cream Puffle', tint: 0xffe8c0, speed: 1.04, jump: 1.1 },
  woolrainbow: { name: 'Rainbow Wool Puffle', tint: 0xffd0c0, speed: 1.05, jump: 1.12 },
  cuddlecloud: { name: 'Cuddle Puffle', tint: 0xffd0ec, jump: 1.13, roll: 1.03 },
  silkveil: { name: 'Silk Puffle', tint: 0xc8a8ff, speed: 1.04, jump: 1.08 },
  starwish: { name: 'Wish Puffle', tint: 0x9ad8ff, jump: 1.14 },
  rainbowveil: { name: 'Veil Puffle', tint: 0xb0a0ff, speed: 1.06, roll: 1.08 },
  sorbetcloud: { name: 'Sorbet Puffle', tint: 0xffc8e0, jump: 1.1, roll: 1.05 },
  cake: { name: 'Cake Puffle', tint: 0xffe3c2, speed: 1.03, jump: 1.04, roll: 1.1 },
  palmie: { name: 'Palm Puffle', tint: 0x8fdd6a, speed: 1.03, jump: 1.1 },
  radioactive: { name: 'Toxic Puffle', tint: 0xc6ff4a, speed: 1.06, roll: 1.1 },
  crystal: { name: 'Crystal Puffle', tint: 0x8ff0ff, jump: 1.03, roll: 1.3 },
  frost: { name: 'Frost Puffle', tint: 0xdff6ff, speed: 1.05, jump: 0.98, roll: 1.15 },
  shadow: { name: 'Shadow Puffle', tint: 0x9d7bff, speed: 1.04, jump: 1.06 },
  neon: { name: 'Neon Puffle', tint: 0x5fffe0, speed: 1.08, roll: 1.2 },
  dream: { name: 'Dream Puffle', tint: 0xffd6f2, jump: 1.12 },
  desert: { name: 'Dune Puffle', tint: 0xe7d19c, speed: 1.04, roll: 1.15 },
  volcano: { name: 'Ember Puffle', tint: 0xff8a4a, speed: 1.05 },
  galaxy: { name: 'Galaxy Puffle', tint: 0xc6a8ff, jump: 1.08, roll: 1.15 },
  sky: { name: 'Sky Puffle', tint: 0xd8f0ff, jump: 1.14 },
  ocean: { name: 'Tide Puffle', tint: 0x8fe8ff, speed: 1.06, roll: 1.1 },
};
const MAX_SPEED = 18;
const RUN_START_S = 12;
const STAGE_LENGTH = 520;
const JUMP_V = 9.3;

/** Fits any angle into -PI..PI, so a walk turn uses the short way round. */
const wrapPi = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
// Movement moves: roll, dash and roll jump. Times are seconds, spin values
// are radians per second (1080° and 1440°).
// A roll is a short dodge: about 10 m at base speed, so it never locks you in
// long enough to miss the next hazard.
const MOVE_ROLL = { duration: 0.7, speed: 1.6, spin: Math.PI * 6 };
// Sonic Rush roll: a swipe down bursts the pace, then it eases back.
const RUSH_ROLL = { duration: 1.15, burst: 1.62, floor: 1.18, decay: 0.45, spin: 26 };
// A dash is one quick burst. It lifts the run to a set speed, a little above
// the run's own top speed, so the track never runs faster than it can be read.
const MOVE_DASH = { duration: 1, speed: 20 };
// The roll jump lands just before its timer runs out, so it comes back down
// into the roll. Its arc peaks under the covered bridges on the track.
const MOVE_ROLL_JUMP = { force: 12.5, boost: 1.3, spin: Math.PI * 12, duration: 0.95 };
// A spin is a short airborne attack: it clears everything within its radius,
// a little under one lane (LANE_W is 2.6).
const MOVE_SPIN = { duration: 0.55, spin: Math.PI * 8, radius: 2.4 };

// Launchers on the track: the candy cannon, the catapult and the bungee
// platform. Each is a short charge, a flight arc and a soft landing.
// `miles` is the flight's distance multiplier: flight metres count three
// times, and the extra metres land on the score at touchdown. `airCoin` and
// `airGem` are the air-loot multipliers for pickups taken in flight.
const RIDES = {
  cannon: { charge: 0.42, height: 7.4, air: 3.4, pace: 1.7, lens: 18, name: 'RAINBOW CANNON', miles: 3, airCoin: 2, airGem: 3 },
  catapult: { charge: 0.36, height: 10.2, air: 2.7, pace: 2.05, lens: 18, name: 'CATAPULT', miles: 3, airCoin: 2, airGem: 3 },
  bungee: { charge: 0.34, height: 12.0, air: 2.5, pace: 1.85, lens: 16, name: 'BUNGEE BOUNCE', miles: 3, airCoin: 2, airGem: 3 },
};
const RIDE_RECOVER = 0.3;

const SPRING_V = 12.8;
const LAUNCH_STYLES = {
  candy: ['paddle', 'slingshot'],
  palmie: ['slingshot', 'paddle'],
  radioactive: ['cannon', 'slingshot'],
  crystal: ['paddle', 'slingshot'],
  frost: ['paddle', 'slingshot'],
  shadow: ['cannon', 'slingshot'],
  neon: ['paddle', 'cannon'],
  dream: ['slingshot', 'paddle'],
  spirit: ['slingshot', 'paddle'],
  sky: ['slingshot', 'geyser', 'paddle'],
  ocean: ['geyser', 'paddle'],
  desert: ['cannon', 'paddle'],
  volcano: ['cannon', 'slingshot'],
  temple: ['paddle', 'slingshot'],
  galaxy: ['cannon', 'geyser'],
  rift: ['cannon', 'geyser'],
  creator: ['slingshot', 'geyser'],
  farland: ['geyser', 'slingshot'],
  spaghetti: ['paddle', 'cannon', 'geyser'],
  donut: ['paddle', 'slingshot'],
  chocolate: ['cannon', 'paddle'],
  lollipop: ['slingshot', 'paddle'],
  gummy: ['geyser', 'slingshot'],
  caneforest: ['slingshot', 'paddle', 'geyser'],
  chocolatelava: ['cannon', 'geyser', 'slingshot'],
  luckygalaxy: ['horseshoe'],
  lullaby: ['slingshot', 'paddle'],
};
// Mint spikes: a capped speed rush and rationed power gifts.
const MINT_RUSH_MAX = 4.5;
const MINT_RUSH_GAIN = 2.2;
const MINT_GIFT_GAP = 40;
const MINT_GIFT_COOLDOWN = 6;

const LAUNCH_NAMES = {
  paddle: 'PADDLE POP',
  slingshot: 'SLINGSHOT LAUNCH',
  cannon: 'PUFFLE CANNON',
  geyser: 'GEYSER LAUNCH',
  donut: 'DONUT SLIDE BOUNCE',
  board: 'BOUNCY BOARD LAUNCH',
  cannonball: 'CANNONBALL DROP',
  rocket: 'ROCKET LAUNCH',
  boomerang: 'BOOMERANG HOP',
  horseshoe: 'LUCKY HORSESHOE',
};


const GHOST_STEP = 0.25;

export class Game {
  constructor(env) {
    Object.assign(this, env);
    this.state = 'title';
    /** The new 3D model file: every Puffle wears it, plain, with no skin.
     *  A Candy Rush character brings its own GLB model from this.characterModels. */
    // A Candy Crew character wears its own GLB model once it has loaded;
    // every other Puffle wears the shared model file.
    this.characterModel = (species) =>
      (species?.model && this.characterModels?.[species.model]) ||
      this.playerModel || this.puffleModels?.white || this.puffleModels?.confetti || null;
    // run | dash | roll | rollJump
    this.move = { state: 'run', t: 0, baseFov: 0 };
    // The launcher ride: charge, flight, landing.
    this.launchRide = { active: false, phase: 'run', t: 0, fov: 0, kind: 'cannon', cfg: RIDES.cannon, credit: 0, loot: { coins: 0, gems: 0 } };
    this.speedLineT = 0;
    this.input = { left: false, right: false };
    // Finger / mouse follow: a lateral target the Puffle eases toward.
    this.follow = { active: false, target: 0, speed: 12 };
    this.jumpQueued = false;
    this.jumpHeld = false;
    this.slideQueued = false;
    this.diveQueued = false;
    this.move.state = 'run';
    this.move.t = 0;
    this.move.baseFov = 0;
    this.ride = null;
    this.coinStormTick = 0;
    this.autopilotTick = 0;
    this.dragSteer = 0;
    this.steer = 0;
    this.knockT = 0;
    this.knockX = 0;
    this.onPath = true;
    this.lean = 0;
    this.squash = 1;
    this.tilt = 0;
    this.shake = 0;
    this.padCd = 0;
    this.time = 0;
    this.trailT = 0;
    this.petalT = 0;
    this.sparkleT = 0;
    this.missionTick = 0;
    this.yaw = 0;
    this.biome = 0;
    this.puffle = null;
    // The level's cap: a transformation that lasts until the next portal.
    this.cap = null;
    this.capDef = null;
    this.capMesh = null;
    this.capBurnT = 0;
    this.capShieldT = 0;
    this.turnArmed = 0;
    this.turnArmedT = 0;
    this.launchT = 0;
    this.launchStyle = '';
    this.launchBlast = false;
    this.launchBurst = false;
    this.pollenTick = 0;
    this.candyBurstTick = 0;
    this.mode = 'run';
    this.zipOff = false;
    this.cartLean = 0;
    this.rollAngle = 0;
    this.rollTrailT = 0;

    this.camPos = new THREE.Vector3(0, 2.4, 5.4);
    this.camLook = new THREE.Vector3(0, 1.0, 0);

    this.setSpecies(this.save.d.selectedSpecies);
    this.buildRide();
    // Pets and the pace ghost are built after the title shows, or on PLAY.
    this.resetRun({ ghost: false });
    this.ui.setWallet(this.save.d);
    this.ui.setBest(this.save.d.best, this.save.d.bestScore);
    this.ui.hideHud();
    this.ui.hideOver();
    this.ui.hidePause();
    this.ui.showTitle(this.titleState());
    this.snapCamera();
    this.bindVisibility();
    // Desktop users get keyboard controls; touch controls remain available.
    // Pause and start keys always work; the rest of the keyboard is only for
    // the desktop preview.
    this.bindMenuKeys();
    if (this.keyboard) this.bindKeyboard();
  }

  titleState() {
    const wearer = this.wearer ? this.wearer(this.save.d.selectedSpecies) : getSpecies(this.save.d.selectedSpecies);
    return {
      speciesName: wearer.name,
      species: wearer,
      best: this.save.d.best,
      bestScore: this.save.d.bestScore,
      coins: this.save.d.coins,
      blossoms: this.save.d.blossoms,
      keys: this.save.d.keys,
      gift: this.save.giftAvailable(),
      season: this.save.seasonAvailable(),
    };
  }

  /* ── character ─────────────────────────────────────────────── */

  setSpecies(id, speciesOverride = null, force = false) {
    // With no species given, the Puffle is dressed as the title card shows it,
    // so a saved body colour or worn skin follows every rebuild.
    const species = speciesOverride || (this.wearer ? this.wearer(id) : getSpecies(id));
    // The worn skin also counts: the same Puffle with a new skin is a new look.
    const look = species.id + '|' + (species.modelSkin || '') + '|' + (species.coatPicture || '') + '|' + (species.dye || '');
    if (!force && this.puffle && this.puffle.speciesId === look) return;
    if (this.shadow) {
      this.scene.remove(this.shadow);
      this.shadow.material.map?.dispose?.();
      this.shadow.material.dispose();
      this.shadow.geometry.dispose();
      this.shadow = null;
    }
    this.puffleTint = null;
    if (this.puffle) disposePuffle(this.puffle);
    // Every Puffle is the new 3D model file. A Candy Rush character uses its own GLB.
    this.puffle = buildPuffle(species, this.characterModel(species));
    this.puffle.speciesId = look;
    // A coat picture skin also lies on the floor of every realm.
    this.world?.setPlayerCoat?.(species.coatPicture || '');
    this.puffle.aura.userData.baseColor = this.puffle.aura.material.color.getHex();
    this.scene.add(this.puffle.pivot);
    this.puffle.pivot.position.set(this.player?.x || 0, this.player?.y || 0, this.player?.z || 0);

    // ground shadow lives in world space so it stays put while jumping
    this.shadow = this.puffle.shadow;
    this.puffle.pivot.remove(this.shadow);
    this.scene.add(this.shadow);

    this.mountBoard();
    if (this.capDef) this.buildCapMesh(this.capDef);
  }

  /* ── caps ──────────────────────────────────────────────────── */

  applyCap(id, { announce = false } = {}) {
    const def = CAP_BY_ID[id] || CAPS[0];
    this.cap = def.id;
    this.capDef = def;
    this.capBurnT = 0;
    this.capShieldT = 0;
    this.buildCapMesh(def);
    this.ui.setCap?.(def, announce);
  }

  /** Entering a realm hands over that realm's own cap. */
  applyRealmCap(index, { announce = false } = {}) {
    const biome = this.world?.biome || BIOMES[index % BIOMES.length];
    this.applyCap(capForRealm(biome.id, index).id, { announce });
  }

  /** The realm's native Puffle: its colour, speed, hop and roll. */
  applyRealmPuffle() {
    const biome = this.world?.biome || BIOMES[this.biome];
    const preset = REALM_PUFFLES[biome.id] || {};
    this.realmSkill = {
      name: preset.name || `${biome.name.split(' ')[0]} Puffle`,
      speed: preset.speed || 1,
      jump: preset.jump || 1,
      roll: preset.roll || 1,
    };
    // The Puffle keeps its own colours in every realm, so the coat you picked
    // in the shop is the coat you see while you run. Only the run stats change.
    if (!this.puffleTint) this.cachePuffleTint();
  }

  buildCapMesh(def) {
    if (this.capMesh) {
      this.capMesh.parent?.remove(this.capMesh);
      this.capMesh.traverse?.((o) => o.geometry?.dispose?.());
      this.capMesh = null;
    }
    if (!this.puffle || !def) return;
    // A Puffle that wears its own crown mark keeps it: a realm hat would hide
    // the flame, the ice, the bolt or the leaf.
    if (this.puffle.headMark) return;
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(def.color),
      emissive: new THREE.Color(def.glow),
      emissiveIntensity: 0.5,
      roughness: 0.4,
      metalness: 0.15,
    });
    const group = new THREE.Group();
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.32, 18), mat);
    crown.position.y = 0.32;
    group.add(crown);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.045, 20), mat);
    brim.scale.set(1, 1, 1.6);
    brim.position.set(0, 0.17, -0.14);
    brim.rotation.x = 0.14;
    group.add(brim);
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.085),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: new THREE.Color(def.glow), emissiveIntensity: 1.3 })
    );
    gem.position.y = 0.49;
    group.add(gem);
    // Straight on the head, not tilted.
    group.position.set(0, 0.86, 0.02);
    this.puffle.inner.add(group);
    this.capMesh = group;
  }

  /** Per-frame cap effects that don't need their own hook. */
  stepCap(dt) {
    if (this.capBurnT > 0) this.capBurnT = Math.max(0, this.capBurnT - dt);
    if (this.bumpToastT > 0) this.bumpToastT = Math.max(0, this.bumpToastT - dt);
    if (this.gemToastT > 0) this.gemToastT = Math.max(0, this.gemToastT - dt);
    if (this.cap !== 'prism') return;
    if (this.power.shield > 0) {
      this.capShieldT = 0;
      return;
    }
    this.capShieldT += dt;
    if (this.capShieldT > 7) {
      this.capShieldT = 0;
      this.power.shield = 8;
      this.ui.setPowers(this.power);
      this.ui.toast('PRISM CAP · SHIELD BACK', 'good');
    }
  }

  mountBoard() {
    const colors = getBoard(this.save.d.selectedBoard);
    if (this.boardMesh) {
      this.boardMesh.parent?.remove(this.boardMesh);
      this.boardMesh.traverse((o) => {
        o.geometry?.dispose?.();
        // A floor board paints its own deck picture, so free that too.
        if (o.material?.map && o.material.map !== this.world?.textures?.gummyGround) o.material.map.dispose?.();
      });
    }
    const group = new THREE.Group();
    // A floor board wears the floor's own picture on its deck.
    const floorTex = colors.floor ? this.floorTexture?.(colors.floor) : null;
    const designTex = colors.design ? boardDesignTexture(colors.design, colors.accents, colors.deck) : null;
    const deckTex = floorTex || designTex;
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(1.25, 0.09, 0.62),
      new THREE.MeshStandardMaterial({
        color: deckTex ? 0xffffff : colors.deck,
        map: deckTex || null,
        roughness: 0.35,
        metalness: 0.15,
      })
    );
    deck.position.y = 0.04;
    group.add(deck);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.6, 0.045, 6, 20),
      new THREE.MeshStandardMaterial({
        color: colors.rim,
        emissive: colors.glow,
        emissiveIntensity: 0.9,
        roughness: 0.3,
      })
    );
    rim.rotation.x = -Math.PI / 2;
    rim.scale.set(1.05, 0.52, 1);
    rim.position.y = 0.07;
    group.add(rim);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: softCircleTexture(128, 0.45),
        color: colors.glow,
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glow.scale.set(1.6, 0.6, 1);
    glow.position.y = 0.1;
    group.add(glow);
    group.visible = false;
    this.puffle.pivot.add(group);
    this.boardMesh = group;
  }

  /** Mine cart, river raft and zip trapeze that appear during set pieces. */
  buildRide() {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xb98a68, roughness: 0.7 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x6f4a33, roughness: 0.8 });
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0xaab3c2,
      roughness: 0.35,
      metalness: 0.65,
    });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xffd36e,
      emissive: 0xffa02f,
      emissiveIntensity: 0.9,
      roughness: 0.3,
    });

    const cart = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.66, 2.4), woodMat);
    body.position.y = 0.36;
    cart.add(body);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.1, 2.48), darkMat);
    rim.position.y = 0.7;
    cart.add(rim);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 12), metalMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(sx * 0.82, 0.24, sz * 0.78);
        cart.add(wheel);
      }
    }
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), glowMat);
    lamp.position.set(0, 0.85, -1.05);
    cart.add(lamp);
    cart.visible = false;
    this.scene.add(cart);
    this.cart = cart;

    const raft = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 2.9, 8), woodMat);
      log.rotation.x = Math.PI / 2;
      log.position.set((i - 2) * 0.42, 0.12, 0);
      raft.add(log);
    }
    for (const z of [-0.9, 0.9]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.05, 0.1), darkMat);
      strap.position.set(0, 0.3, z);
      raft.add(strap);
    }
    raft.visible = false;
    this.scene.add(raft);
    this.raft = raft;

    const bar = new THREE.Group();
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 6), darkMat);
    cable.position.y = 0.35;
    bar.add(cable);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 6), metalMat);
    handle.rotation.z = Math.PI / 2;
    bar.add(handle);
    for (const sx of [-0.28, 0.28]) {
      const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 6), darkMat);
      strap.position.set(sx, -0.25, 0);
      bar.add(strap);
    }
    bar.visible = false;
    this.scene.add(bar);
    this.zipBar = bar;
  }

  /* ── run lifecycle ─────────────────────────────────────────── */

  resetRun({ ghost = true } = {}) {
    this.cosmosWorldId = Math.max(0, Math.min(10000, Math.floor(Number(this.save.d.cosmosWorldId) || 0)));
    const startRealm = this.cosmosWorldId ? 0 : Math.min(this.save.d.startRealm || 0, BIOMES.length - 1);
    this.biome = startRealm;
    // The plan stage this run starts on, for the stage name and the jump feel.
    this.stage = isStageRealm(startRealm) ? stageForRealm(startRealm) : null;
    this.world.setBiome(startRealm, this.cosmosWorldId ? cosmosBiome(this.cosmosWorldId) : null);
    this.applyRealmCap(startRealm);
    this.applyRealmPuffle();
    this.world.setCourseMode(this.save.d.courseMode);
    // The pastel look the player picked for every level.
    this.world.setPastelLook(this.save.d.pastelLook || 'auto');
    this.world.reset();
    this.groundTrail?.clear();
    for (const t of this.petTrails || []) t.clear();
    this.lavaRescue = null;
    this.treeRide = null;
    this.mountainZipAt = null;
    this.chocoSlideT = 0;
    this.launchRide = { active: false, phase: 'run', t: 0, fov: 0, kind: 'cannon', cfg: RIDES.cannon, credit: 0, loot: { coins: 0, gems: 0 } };
    this.mintRushT = 0;
    this.mintGiftCd = 0;
    this.mintGiftS = -999;
    this.mapBounceT = 0;
    this.mapBouncePhase = 0;
    this.splashTick = 0;
    this.slidePieceId = -1;
    this.padRide = null;
    this.rescueCd = 0;
    this.finished = false;
    // No camera sweep on entry: the run starts at once.
    this.ghostBanished = false;
    this.ghostWarned = false;
    if (ghost) {
      this.disposeGhost();
      this.initGhost();
    } else {
      this.ghostRec = { t: 0, s: [], l: [] };
    }
    if (this.dirtFlower) this.dirtFlower.visible = false;
    if (this.slideTube) this.slideTube.visible = false;
    if (this.slideGlow) this.slideGlow.visible = false;
    // Every portal opens: the run is one endless path through all the realms.
    this.world.gateOpen = () => true;
    this.levelStartS = RUN_START_S;
    this.levelLength = Math.max(1, this.world.nextGate - RUN_START_S);
    this.player = {
      s: RUN_START_S,
      x: 0,
      y: 0,
      z: 0,
      faceYaw: 0,
      speed: BASE_SPEED,
      grounded: true,
      jumps: 0,
      invuln: 0,
      slide: 0,
      dive: 0,
      lane: 0,
      lanePos: 0,
      vy: 0,
    };
    this.coins = 0;
    this.gems = 0;
    // Every coin and gate leaves part of the path behind as diamond dust.
    this.diamonds = 0;
    this.coinRemainder = 0;
    this.blossoms = 0;
    this.banked = { coins: 0, gems: 0, blossoms: 0, gates: 0, shards: 0, crystals: 0, dist: 0 };
    this.pickupPoints = 0;
    this.score = 0;
    this.distance = 0;
    this.rideCredit = 0;
    this.combo = 0;
    this.comboT = 0;
    this.mult = 1;
    this.power = Object.fromEntries(Object.keys(POWERUPS).map((k) => [k, 0]));
    this.shards = 0;
    this.specialCd = 0;
    this.magnetised = !!getSpecies(this.save.d.selectedSpecies).magnetised;
    this.wildCount = 0;
    this.realm = startRealm;
    // The HUD level number is the realm you are actually in, not the count of
    // gates cleared, so starting from level 55 says LEVEL 55.
    this.stageNo = this.cosmosWorldId ? BIOMES.length + this.cosmosWorldId : startRealm + 1;
    this.save.noteEntry(this.stageNo, this.save.d.selectedSpecies);
    this.weather = null;
    this.weatherT = 0;
    this.wildT = 200;
    this.skill = getSpecies(this.save.d.selectedSpecies).skill || 'Double Jump';
    // The chosen Puffle's own element ability, from hollow.js.
    this.ability = ABILITY_IDS.includes(getSpecies(this.save.d.selectedSpecies).ability)
      ? getSpecies(this.save.d.selectedSpecies).ability
      : 'rainbow';
    this.abilityT = 0;
    this.abilityCd = 0;
    this.abilityGlow = { fire: 0xff6a1a, ice: 0x8fe6ff, electric: 0xfff06a, nature: 0x8aff9a, shadow: 0x8a5cf5, rainbow: 0xff8fd0 };
    this.phaseT = 0;
    this.slamQueued = false;
    this.holdT = 0;
    this.heldSinceJump = false;
    this.slamLock = false;
    this.pendingJumps = 0;
    this.teamed = (this.save.d.team || []).slice(0, 5);
    this.board = { active: false, t: 0, used: false };
    this.gateCount = 0;
    this.portalTrick = null;
    this.portalBonusGems = 0;
    // Keep the Holo Fever charge when a run is restarted after a hit.
    this.fever = this.fever || new Fever();
    this.fever.reset();
    this.revived = false;
    this.runTime = 0;
    this.mysteryNextS = 140;
    this.plinkoNextS = 700;
    this.timeCredited = 0;
    this.zipRide = { active: false, t: 0, biome: 0 };
    this.zipCableT = 0;
    this.skidT = 0;
    this.rollLevel = false;
    this.puffleTint = null;
    if (this.zipCable) this.zipCable.visible = false;
    this.input.left = false;
    this.input.right = false;
    this.slowT = 0;
    this.follow.active = false;
    this.follow.target = 0;
    this.steer = 0;
    this.lean = 0;
    this.squash = 1;
    this.tilt = 0;
    this.shake = 0;
    this.padCd = 0;
    this.knockT = 0;
    this.knockX = 0;
    this.onPath = true;
    this.jumpQueued = false;
    this.jumpHeld = false;
    this.slideQueued = false;
    this.diveQueued = false;
    this.move.state = 'run';
    this.move.t = 0;
    this.move.baseFov = 0;
    this.ride = null;
    this.coinStormTick = 0;
    this.autopilotTick = 0;
    this.dragSteer = 0;
    this.newBest = false;
    this.overShown = false;
    this.deadT = 0;
    this.deathReason = '';
    this.turnArmed = 0;
    this.turnArmedT = 0;
    this.laneLean = 0;
    this.turnFlash = 0;
    this.mode = 'run';
    this.zipOff = false;
    this.cartLean = 0;
    this.rollAngle = 0;
    this.rollTrailT = 0;
    if (this.cart) this.cart.visible = false;
    if (this.raft) this.raft.visible = false;
    if (this.zipBar) this.zipBar.visible = false;

    this.save.visitRealm(startRealm);
    this.onBiome?.(this.world.biome, true);
    // The theme settles once the run mode and stage are set, so a rolling run
    // or a picked look shows its own sky from the first frame.
    this.themeSettle?.();

    if (this.puffle) {
      this.puffle.pivot.position.set(0, 0, 0);
      this.puffle.root.rotation.set(0, 0, 0);
      this.puffle.root.scale.set(1, 1, 1);
      this.puffle.inner.rotation.set(0, 0, 0);
      this.puffle.pivot.visible = true;
      this.yaw = 0;
    }
    if (this.boardMesh) this.boardMesh.visible = false;
    this.syncPlayer();
    this.ui.resetCounters();
    this.ui.setPowers(this.power);
    this.ui.setHud({
      coins: 0,
      blossoms: 0,
      score: 0,
      mult: 1,
      dist: 0,
      board: 'ready',
      ...this.stageState(),
    });
    this.showTurnHint(null);
    this.ui.setGhost(null);
  }

  /**
   * The realm the next portal opens into. It is one endless chain: every realm
   * in order, and after the last one the trail loops back to the first.
   */
  nextLevelIndex() {
    return (this.biome + 1) % BIOMES.length;
  }

  /**
   * Not every portal is the next door. Some loop you back over ground you just
   * ran, some fling you several realms ahead: the trail is never predictable.
   */
  rollPortalTarget() {
    // Campaign realms stay in their authored order. Other realms can open a
    // loop, a wild jump, or a rare secret detour with a small gem bonus.
    const stageNextRealm = isStageRealm(this.biome)
      ? nextStage(stageForRealm(this.biome)).realm
      : null;
    const adventure = choosePortalAdventure(
      this.biome,
      BIOMES.length,
      Math.random(),
      Math.random(),
      stageNextRealm,
    );
    this.portalTrick = adventure.message;
    this.portalBonusGems = adventure.bonusGems;
    return adventure.target;
  }

  /** How hard this level pulls down. A stage sets its own pull and jump. */
  get gravity() {
    return this.stage ? GRAVITY * (-this.stage.gravity / 44) : GRAVITY;
  }

  /** The jump speed of this level. A stage with low gravity jumps softer. */
  get jumpSpeed() {
    return this.stage ? JUMP_V * (this.stage.jumpForce / 17.2) : JUMP_V;
  }

  stageState() {
    const nextGate = this.world.gates.find((gate) => !gate.passed && gate.s >= this.player.s);
    const end = nextGate?.s ?? this.levelStartS + this.levelLength;
    const length = Math.max(1, end - this.levelStartS);
    return {
      stage: this.stageNo || this.biome + 1,
      // The plan stage number and name, for the HUD tag and the result banner.
      planStage: this.stage ? this.stage.n : 0,
      planStageName: this.stage ? this.stage.name : '',
      stageName: this.stage
        ? this.stage.name
        : this.save.d.courseMode === 'rolling'
          ? `Rolling Rush · ${this.world.biome.name}`
          : this.world.biome.name,
      stageProgress: THREE.MathUtils.clamp((this.player.s - this.levelStartS) / length, 0, 1),
      portalDist: Math.max(0, Math.ceil(end - this.player.s)),
      floorName: this.world.sectionSkin?.name || '',
    };
  }

  start() {
    this.audio.init();
    this.audio.resume();
    this.resetRun();
    this.audio.playBiomeMusic(this.world.biome, 0);
    // Each world gets a short signature launch, so entering a level feels
    // like travelling into that biome rather than simply starting to run.
    this.launchStyle = entryLaunchStyle(this.world.biome?.id, this.stageNo);
    this.launchT = 0;
    this.launchBlast = false;
    this.launchBurst = false;
    this.launchBounce = 0;
    this.clearLaunchProp();
    this.world.clearLaunchRig();
    this.player.s = RUN_START_S;
    this.player.y = this.world.groundHeight(this.player.s);
    this.player.grounded = false;
    this.player.vy = 0;
    this.syncPlayer();
    this.buildLaunchProp(this.launchStyle);
    this.state = 'launching';
    this.ui.hideTitle();
    this.ui.hideOver();
    this.ui.hidePause();
    this.ui.closePanel();
    this.ui.showHud();
    this.jumpQueued = false;
    this.slideQueued = false;
    this.move.state = 'run';
    this.move.t = 0;
    this.ui.toast(`LEVEL ${this.stageNo} · ${this.world.biome.name.toUpperCase()}`, 'good');
    // A quick tap on PLAY can beat the idle pet build; finish it here.
    if (!this.pets) this.buildPets();
    this.snapCamera();
  }

  /** The contraption the Puffle rides in during the entry launch. */
  buildLaunchProp(style) {
    this.clearLaunchProp();
    if (!['cannonball', 'rocket', 'boomerang', 'horseshoe', 'marshmallow', 'mushroom'].includes(style)) return;
    const group = new THREE.Group();
    const glow = new THREE.Color(this.world.biome.crystal);
    if (style === 'cannonball') {
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.8, 20, 14),
        new THREE.MeshStandardMaterial({ color: 0x2f2e3a, metalness: 0.8, roughness: 0.3, emissive: 0x140f1e, emissiveIntensity: 0.7 })
      );
      ball.position.y = 0.8;
      ball.castShadow = true;
      group.add(ball);
      const seam = new THREE.Mesh(
        new THREE.TorusGeometry(0.8, 0.05, 6, 26),
        new THREE.MeshBasicMaterial({ color: glow })
      );
      seam.rotation.x = Math.PI / 2;
      seam.position.y = 0.8;
      group.add(seam);
    } else if (style === 'rocket') {
      for (let i = 0; i < 3; i++) {
        const angle = (i / 3) * Math.PI * 2;
        const fin = new THREE.Mesh(
          new THREE.BoxGeometry(0.12, 0.62, 0.5),
          new THREE.MeshStandardMaterial({ color: 0xff6fae, metalness: 0.25, roughness: 0.45 })
        );
        fin.position.set(Math.cos(angle) * 0.36, 0.32, Math.sin(angle) * 0.36);
        fin.rotation.y = -angle;
        group.add(fin);
      }
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.34, 1.4, 10),
        new THREE.MeshBasicMaterial({ color: 0xffc46b, transparent: true, opacity: 0.9 })
      );
      flame.rotation.x = Math.PI;
      flame.position.y = -0.4;
      group.add(flame);
      this.launchFlame = flame;
    } else if (style === 'marshmallow') {
      const cushion = new THREE.Mesh(
        new THREE.SphereGeometry(1, 24, 16),
        new THREE.MeshStandardMaterial({ color: 0xffd9ec, roughness: 0.34, emissive: 0xff8fc2, emissiveIntensity: 0.22 })
      );
      cushion.scale.set(1.38, 0.34, 0.92);
      cushion.position.y = -0.58;
      cushion.castShadow = true;
      group.add(cushion);
      const swirl = new THREE.Mesh(
        new THREE.TorusGeometry(0.64, 0.075, 8, 32),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 })
      );
      swirl.rotation.x = Math.PI / 2;
      swirl.position.set(0, -0.27, 0);
      group.add(swirl);
    } else if (style === 'mushroom') {
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.34, 0.46, 0.72, 18),
        new THREE.MeshStandardMaterial({ color: 0xfff0d5, roughness: 0.62 })
      );
      stem.position.y = -0.55;
      stem.castShadow = true;
      group.add(stem);
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(1, 24, 16),
        new THREE.MeshStandardMaterial({ color: 0xff789e, roughness: 0.42, emissive: 0x9d294f, emissiveIntensity: 0.18 })
      );
      cap.scale.set(1.24, 0.42, 0.94);
      cap.position.y = -0.18;
      cap.castShadow = true;
      group.add(cap);
      for (const [x, z, scale] of [[-0.55, 0.08, 0.14], [0.35, 0.42, 0.18], [0.58, -0.28, 0.12], [-0.12, -0.52, 0.1]]) {
        const spot = new THREE.Mesh(new THREE.SphereGeometry(scale, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        spot.position.set(x, 0.04, z);
        group.add(spot);
      }
    } else if (style === 'horseshoe') {
      // A little golden horseshoe the Puffle rides in, like the charm.
      const shoe = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.16, 8, 24, Math.PI * 1.35),
        new THREE.MeshStandardMaterial({ color: 0xffd34a, metalness: 0.55, roughness: 0.3, emissive: 0xffa31c, emissiveIntensity: 0.4 })
      );
      shoe.rotation.z = -Math.PI * 0.175;
      shoe.position.y = 0.32;
      shoe.castShadow = true;
      group.add(shoe);
      for (let i = 0; i < 5; i++) {
        const angle = -Math.PI * 0.18 + (i / 4) * Math.PI * 1.36;
        const stud = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.075, 0),
          new THREE.MeshBasicMaterial({ color: i % 2 ? 0x8ff0ff : 0xffffff })
        );
        stud.position.set(Math.cos(angle) * 0.62, 0.32 + Math.sin(angle) * 0.62, 0);
        group.add(stud);
      }
    } else {
      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(
          new THREE.BoxGeometry(1, 0.13, 0.28),
          new THREE.MeshStandardMaterial({ color: 0xd9a25a, roughness: 0.6 })
        );
        arm.position.set(side * 0.4, 0.12, 0);
        arm.rotation.z = side * 0.62;
        group.add(arm);
      }
    }
    group.visible = false;
    this.scene.add(group);
    this.launchProp = group;
    this.launchPropStyle = style;
  }

  clearLaunchProp() {
    if (!this.launchProp) return;
    this.scene.remove(this.launchProp);
    this.launchProp.traverse((object) => {
      object.geometry?.dispose?.();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) material?.dispose?.();
    });
    this.launchProp = null;
    this.launchFlame = null;
    this.launchPropStyle = '';
  }

  updateLaunchProp(dt, t) {
    const prop = this.launchProp;
    if (!prop) return;
    const p = this.player;
    prop.visible = true;
    prop.position.set(p.x, p.y, p.z);
    if (this.launchPropStyle === 'marshmallow') {
      prop.rotation.z = Math.sin(t * Math.PI * 6) * 0.08;
      prop.scale.y = 0.88 + Math.abs(Math.sin(t * Math.PI * 3)) * 0.2;
    } else if (this.launchPropStyle === 'mushroom') {
      prop.rotation.z = Math.sin(t * Math.PI * 2.5) * 0.12;
      prop.scale.y = 0.92 + Math.abs(Math.sin(t * Math.PI * 2.5)) * 0.18;
    } else if (this.launchPropStyle === 'boomerang') {
      prop.rotation.y = t * 17;
      prop.rotation.z = Math.sin(t * Math.PI) * 0.5;
    } else if (this.launchPropStyle === 'cannonball') {
      prop.rotation.z = -t * 10;
      prop.rotation.x = t * 3;
    } else if (this.launchPropStyle === 'rocket') {
      prop.rotation.y = t * 2.4;
      if (this.launchFlame) {
        const flicker = 0.75 + Math.random() * 0.5;
        this.launchFlame.scale.set(flicker, 0.85 + Math.random() * 0.7, flicker);
      }
    } else if (this.launchPropStyle === 'horseshoe') {
      prop.rotation.y = t * 8;
      prop.rotation.z = Math.sin(t * Math.PI * 2) * 0.18;
    }
  }

  stepLaunch(dt) {
    const p = this.player;
    const style = this.launchStyle;
    const donutLaunch = style === 'donut';
    const boardLaunch = style === 'board';
    const marshmallowLaunch = style === 'marshmallow';
    const mushroomLaunch = style === 'mushroom';
    const cannonLaunch = style === 'cannon';
    const cannonballLaunch = style === 'cannonball';
    const rocketLaunch = style === 'rocket';
    const boomerangLaunch = style === 'boomerang';
    const duration = donutLaunch
      ? 2.4
      : boardLaunch
        ? 1.9
        : marshmallowLaunch
          ? 2.15
          : mushroomLaunch
          ? 2.0
          : cannonLaunch
            ? 1.5
            : cannonballLaunch
              ? 1.4
              : rocketLaunch
                ? 1.25
                : boomerangLaunch
                  ? 1.7
                  : 1.05;
    const baseFov = this.camBaseFov || this.lensFov || this.camera.fov;
    if (this.launchT === 0) this.launchBlast = false;
    this.launchT = Math.min(1, this.launchT + dt / duration);
    const t = this.launchT;
    const startGround = this.world.groundHeight(RUN_START_S, 0);
    const reach = donutLaunch ? 18 : boardLaunch ? 14 : cannonLaunch ? 17 : cannonballLaunch ? 15 : rocketLaunch ? 11 : boomerangLaunch ? 16 : marshmallowLaunch ? 20 : mushroomLaunch ? 17 : 9;
    let fovTarget = baseFov;
    if (cannonLaunch) {
      // Wind up low, then fire: a hard kick, a fast arc, and a wide lens.
      const WIND = 0.15;
      if (t < WIND) {
        const k = t / WIND;
        p.s = RUN_START_S - k * k * 1.6;
        p.y = startGround + 0.08;
        p.lanePos = 0;
        this.squash = 0.7 + 0.04 * Math.sin(k * Math.PI);
        fovTarget = baseFov - 6 * k;
      } else {
        const u = (t - WIND) / (1 - WIND);
        if (!this.launchBlast) {
          this.launchBlast = true;
          this.shake = Math.max(this.shake, 0.85);
          this.audio.play('jump', { rate: 0.42, gain: 1 });
          this.particles.burst(p.x, startGround + 0.5, p.z, 42, {
            colors: [0xffffff, 0xffd6ee, 0xffd36e, 0x8ff0ff],
            speed: 8,
            size: 1.1,
            life: 0.85,
            gravity: -2.4,
          });
        }
        p.s = RUN_START_S - 1.6 * Math.pow(1 - u, 4) + (1 - (1 - Math.pow(1 - u, 2.6))) * 18.6;
        p.y = startGround + Math.sin(Math.min(1, u * 0.98) * Math.PI) * 4.6 * (1 - 0.22 * u);
        p.lanePos = 0;
        this.squash = 1.3 - 0.3 * u;
        fovTarget = baseFov + 20 * Math.exp(-u * 2.6) + 3 * Math.sin(Math.PI * u);
        if (u > 0.04 && Math.random() < dt * 55) {
          this.particles.burst(p.x + (Math.random() - 0.5) * 1.2, p.y + 0.5 + Math.random(), p.z, 2, {
            colors: [0xffffff, 0xffd6ee, 0xffe9a8],
            speed: 2.2,
            size: 0.42,
            life: 0.38,
            gravity: 0,
          });
        }
      }
    } else if (cannonballLaunch) {
      // Fired out of the cannon, curled up inside a rolling iron ball.
      const WIND = 0.12;
      if (t < WIND) {
        const k = t / WIND;
        p.s = RUN_START_S - k * 0.9;
        p.y = startGround + 0.08;
        p.lanePos = 0;
        this.squash = 0.78;
        fovTarget = baseFov - 5 * k;
      } else {
        const u = (t - WIND) / (1 - WIND);
        if (!this.launchBlast) {
          this.launchBlast = true;
          this.shake = Math.max(this.shake, 0.7);
          this.audio.play('jump', { rate: 0.5, gain: 1 });
          this.particles.burst(p.x, startGround + 0.5, p.z, 34, {
            colors: [0xd8f6ff, 0xffffff, 0xffd36e],
            speed: 6.5,
            size: 1,
            life: 0.8,
            gravity: -2.2,
          });
        }
        p.s = RUN_START_S - 0.9 * Math.pow(1 - u, 4) + (1 - (1 - Math.pow(1 - u, 2.4))) * 14.2;
        p.y = startGround + Math.sin(u * Math.PI) * 3.7;
        p.lanePos = 0;
        fovTarget = baseFov + 18 * Math.exp(-u * 2.6);
        if (Math.random() < dt * 34) {
          this.particles.burst(p.x, p.y + 0.3, p.z, 2, {
            colors: [0xffd36e, 0xffffff],
            speed: 2,
            size: 0.42,
            life: 0.4,
            gravity: 0,
          });
        }
      }
    } else {
      p.s = donutLaunch ? RUN_START_S + t * 18 : RUN_START_S + t * t * (3 - 2 * t) * reach;
      const ground = this.world.groundHeight(p.s, p.lanePos);
      if (donutLaunch || boardLaunch || marshmallowLaunch || mushroomLaunch) {
        const bounce = Math.sin(t * Math.PI * (mushroomLaunch ? 2.5 : 3));
        const bounceHeight = marshmallowLaunch ? 4.25 : mushroomLaunch ? 3.8 : boardLaunch ? 3.5 : 2.8;
        p.y = ground + bounce * bounce * bounceHeight * (1 - 0.45 * t);
        if (this.launchBounce < 3 && t >= (this.launchBounce + 0.5) / 3) {
          this.launchBounce++;
          this.particles.burst(p.x, p.y, p.z, 14, {
            colors: [0xff8fc2, 0xffd36e, 0xffffff],
            speed: 3,
            size: 0.7,
            life: 0.55,
            gravity: -1.8,
          });
        }
        fovTarget = baseFov + 8 * Math.sin(Math.PI * t);
      } else if (rocketLaunch) {
        // Straight up, a hang at the top, then a steep drop onto the trail.
        p.y = ground + Math.sin(Math.PI * Math.pow(t, 0.62)) * 7.3;
        p.lanePos = 0;
        fovTarget = baseFov + 14 * Math.sin(Math.PI * Math.min(1, t * 1.1));
        if (Math.random() < dt * 70) {
          this.particles.burst(p.x, p.y - 0.3, p.z, 2, {
            colors: [0xffb347, 0xff7a4a, 0xffe9b0],
            speed: 2.4,
            size: 0.5,
            life: 0.5,
            gravity: -0.6,
          });
        }
        if (!this.launchBlast && t > 0.06) {
          this.launchBlast = true;
          this.shake = Math.max(this.shake, 0.55);
          this.particles.burst(p.x, startGround + 0.4, p.z, 26, {
            colors: [0xffb347, 0xffffff, 0xff7a4a],
            speed: 6,
            size: 0.9,
            life: 0.7,
            gravity: -1.6,
          });
        }
      } else if (boomerangLaunch) {
        // The boomerang swings wide and carries the Puffle back onto the lane.
        p.y = ground + Math.sin(Math.PI * t) * 2.9;
        p.lanePos = Math.sin(t * Math.PI * 2) * 1.9;
        fovTarget = baseFov + 8 * Math.sin(Math.PI * t);
      } else {
        p.y = ground + Math.sin(t * Math.PI) * (style === 'geyser' ? 3.2 : 2.45);
        fovTarget = baseFov + (style === 'geyser' ? 14 : 8) * Math.sin(Math.PI * t);
      }
    }
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, fovTarget, 11, dt);
    this.camera.updateProjectionMatrix();
    p.vy = 0;
    p.grounded = false;
    p.speed = BASE_SPEED;
    this.distance = p.s - RUN_START_S + this.rideCredit;
    this.syncPlayer();
    this.updateLaunchProp(dt, t);
    if (t > 0.55 && !this.launchBurst) {
      this.launchBurst = true;
      this.particles.burst(p.x, p.y, p.z, 24, {
        colors: [this.world.biome.crystal, 0xffffff, 0xffd36e],
        speed: 4.5,
        size: 0.8,
        life: 0.8,
        gravity: -2,
      });
    }
    if (t >= 1) {
      p.y = this.world.groundHeight(p.s);
      p.grounded = true;
      p.s = RUN_START_S + reach;
      p.lanePos = 0;
      p.lane = 0;
      this.distance = p.s - RUN_START_S + this.rideCredit;
      this.syncPlayer();
      this.camera.fov = baseFov;
      this.camera.updateProjectionMatrix();
      this.squash = 0.86;
      this.shake = Math.max(this.shake, 0.22);
      this.particles.burst(p.x, p.y + 0.1, p.z, 16, {
        colors: [0xffffff, 0xffd6ee, 0xffe9a8],
        speed: 2.6,
        size: 0.6,
        life: 0.5,
        gravity: -1.8,
      });
      this.clearLaunchProp();
      this.world.clearLaunchRig();
      this.state = 'playing';
    }
  }

  home() {
    this.audio.stopMusic();
    this.bankRun();
    this.clearLaunchProp();
    this.state = 'title';
    this.resetRun();
    this.ui.hideOver();
    this.ui.hidePause();
    this.ui.closePanel();
    this.ui.hideHud();
    this.ui.showTitle(this.titleState());
    this.snapCamera();
  }

  quitRun() {
    this.creditPlayTime();
    this.home();
  }

  creditPlayTime() {
    const elapsed = Math.floor((this.runTime || 0) - (this.timeCredited || 0));
    if (elapsed < 1) return 0;
    this.timeCredited = this.runTime;
    this.save.addPlayTime(elapsed);
    this.save.persist();
    return elapsed;
  }

  togglePause() {
    if (this.state === 'launching') {
      // Pausing mid-launch drops the Puffle onto the trail where it is.
      this.state = 'playing';
      this.clearLaunchProp();
      this.world.clearLaunchRig();
    }
    if (this.state === 'playing') {
      this.state = 'paused';
      this.audio.pauseMusic();
      this.showTurnHint(null);
      this.ui.showPause();
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.audio.resumeMusic();
      this.ui.hidePause();
    }
  }

  /** A mid-run Plinko drop: pause the run, play the existing board, reward, resume. */
  triggerInRunPlinko() {
    if (this.state !== 'playing') return;
    this.state = 'plinko';
    this.audio.pauseMusic();
    this.ui.toast('PLINKO · IN-RUN DROP', 'good');
    this.ui.openPlinko();
    const finish = () => {
      this.ui.closePlinko();
      if (this.state === 'plinko') {
        this.state = 'playing';
        this.audio.resumeMusic();
      }
    };
    (async () => {
      const result = this.save.freePlinkoDrop();
      if (!result || result.kind === 'cooldown') {
        this.ui.failPlinko();
        setTimeout(finish, 1400);
        return;
      }
      try {
        await this.ui.animatePlinko(result);
      } catch (error) {
        console.error('[plinko] in-run drop failed', error);
        this.ui.failPlinko();
        setTimeout(finish, 1400);
        return;
      }
      this.ui.refreshWallet(this.save.d);
      setTimeout(finish, 1600);
    })();
  }

  /** Cross the finish banner: a real run ends here, with its results. */
  finishRun() {
    if (this.state !== 'playing' || this.finished) return;
    this.finished = true;
    this.ui.toast('FINISH LINE · RUN COMPLETE', 'good');
    this.die('finish');
  }

  die(reason) {
    if (this.state !== 'playing') return;
    this.state = 'dead';
    this.audio.pauseMusic();
    if (reason === 'hit' || reason === 'hotchocolate') this.audio.play('crash', { rate: reason === 'hotchocolate' ? 0.72 : 1, gain: 0.95 });
    this.deathReason = reason;
    this.deadT = 0;
    this.overShown = false;
    this.showTurnHint(null);

    // High score first, atomically and persisted, so a new best can
    // never break the level, the unlock path or the results screen.
    const result = this.save.recordResult({
      species: this.save.d.selectedSpecies,
      distance: this.distance,
      score: this.score,
      coins: this.coins,
      gates: this.gateCount,
      speed: this.topSpeed || 0,
      realm: this.biome,
      mode: this.save.d.rushMode ? 'rush' : 'normal',
    });
    this.newBest = result.newBest;
    this.newHighScore = result.newHighScore;
    this.creditPlayTime();
    this.bankRun();
    if (this.ghostRec && this.distance > 30) {
      this.save.recordGhost(this.distance, this.ghostRec.s, this.ghostRec.l, this.save.d.selectedSpecies);
    }
    this.save.persist();
    const newAch = this.save.checkAchievements();
    for (const a of newAch) this.ui.toast(`ACHIEVEMENT · ${a.label.toUpperCase()}`, 'good');
    for (const m of this.save.checkMilestones()) {
      this.ui.toast(`COLLECTION MILESTONE · ${m.label.toUpperCase()} · +${m.reward.coins} STARS`, 'good');
    }
    this.ui.setBest(this.save.d.best, this.save.d.bestScore);
    this.ui.setWallet(this.save.d);
  }

  bankRun() {
    if (!this.banked) return;
    const d = this.save.d;
    d.coins += this.coins - this.banked.coins;
    d.blossoms += this.blossoms - this.banked.blossoms;
    // Diamonds are earned in a run but pay into the crystal bank.
    d.crystals = (d.crystals || 0) + (this.gems - (this.banked.gems || 0));
    d.gates += this.gateCount - this.banked.gates;
    d.shards = (d.shards || 0) + (this.shards - this.banked.shards);
    // Every 600 m of running mints one Cosmic Crystal.
    const crystalsEarned = Math.floor(this.distance / 600);
    d.crystals = (d.crystals || 0) + Math.max(0, crystalsEarned - (this.banked.crystals || 0));
    d.totalCoins = (d.totalCoins || 0) + (this.coins - this.banked.coins);
    if (this.distance > 20) {
      for (const id of this.teamed) {
        this.save.addPetXp(id, Math.floor((this.distance - (this.banked.dist || 0)) / 5));
      }
      this.banked.dist = this.distance;
    }
    this.banked = {
      coins: this.coins,
      blossoms: this.blossoms,
      gates: this.gateCount,
      gems: Math.max(this.banked.gems || 0, this.gems || 0),
      shards: this.shards,
      crystals: Math.max(this.banked.crystals || 0, crystalsEarned),
      dist: this.banked.dist || 0,
    };
    this.save.persist();
    this.ui.refreshWallet(d);
  }

  revive() {
    if (this.state !== 'dead' || this.revived) return;
    if (!this.save.spend(1, 'keys')) return;
    this.revived = true;
    this.particles.clear();

    const p = this.player;
    p.s += 4;
    p.lane = 0;
    p.lanePos = 0;
    this.follow.active = false;
    p.y = 0;
    p.vy = 0;
    p.grounded = true;
    p.slide = 0;
    p.dive = 0;
    this.world.update(p.s);
    this.world.clearAhead(p.s - 2, 16);
    this.syncPlayer();
    p.invuln = 2.6;
    // A short flash on the first hit only, not the whole grace period.
    p.hitFlash = 0;
    this.state = 'playing';
    this.overShown = false;
    this.ui.hideOver();
    this.ui.showHud();
    this.ui.setHud({
      coins: this.coins,
      blossoms: this.blossoms,
      score: this.score,
      mult: this.mult,
      dist: Math.floor(this.distance),
      board: this.board.active ? 'active' : this.board.used ? 'used' : 'ready',
    });
    this.ui.toast('SPIRIT REVIVED', 'good');
    this.particles.burst(p.x, p.y + 0.7, p.z, 40, {
      colors: [0xffffff, 0xffb3e0, 0xbfa8ff, 0x8ff0ff],
      speed: 5,
      size: 1.1,
      life: 1.1,
      gravity: -1,
    });
    this.audio.play('coin', { rate: 0.8, gain: 1 });
  }

  /* ── input ─────────────────────────────────────────────────── */

  requestJump() {
    if (this.state !== 'playing') return;
    // Jumping off a gumball ride is a hop, not a normal jump.
    if (this.ride) {
      this.endRide(true);
      return;
    }
    // A roll never holds a jump back: any jump input jumps out of the roll.
    if (this.startMove('rollJump')) return;
    this.jumpQueued = true;
  }

  /* held jump button / touch: drives the Hover Jetpack thrust */
  setJumpHeld(on) {
    this.jumpHeld = !!on && this.state === 'playing';
  }

  requestSlide() {
    if (this.state === 'playing') this.slideQueued = true;
  }

  /** Roll, dash, roll jump or roll spin. Returns true when the move starts. */
  startMove(kind) {
    const p = this.player;
    const m = this.move;
    if (this.state !== 'playing') return false;
    if (kind === 'roll') {
      if (!p.grounded || m.state === 'roll') return false;
      m.state = 'roll';
      m.t = MOVE_ROLL.duration;
      this.shake = Math.max(this.shake, 0.1);
      this.audio.play('roll', { rate: 1, gain: 0.9 });
      return true;
    }
    if (kind === 'dash') {
      if (m.state === 'dash') return false;
      m.state = 'dash';
      m.t = MOVE_DASH.duration;
      m.baseFov = this.camera.fov;
      // The game's own lens sits wider than 75, so a dash widens it further
      // instead of zooming in.
      m.dashFov = Math.min(104, this.camera.fov * 1.25);
      this.shake = Math.max(this.shake, 0.14);
      this.audio.play('dash', { rate: 1, gain: 0.9 });
      this.ui.toast('DASH!', 'good');
      return true;
    }
    if (kind === 'rollJump') {
      if (m.state !== 'roll') return false;
      m.state = 'rollJump';
      m.t = MOVE_ROLL_JUMP.duration;
      p.vy = MOVE_ROLL_JUMP.force;
      p.grounded = false;
      p.jumps = 1;
      this.squash = 1.16;
      this.audio.play('jump', { rate: 1.35, gain: 0.6 });
      return true;
    }
    if (kind === 'spin') {
      if (p.grounded) return false;
      m.state = 'spin';
      m.t = MOVE_SPIN.duration;
      this.audio.play('spin', { rate: 1, gain: 0.85 });
      return true;
    }
    return false;
  }

  /** A tap jumps, and a tap while rolling jumps out of the roll. */
  tapAction() {
    if (this.state !== 'playing') return;
    // The roll must never take a jump away, so a tap rolls out and up.
    if (this.startMove('rollJump')) return;
    // In the air a tap is a spin; on the ground it is a jump.
    if (this.startMove('spin')) return;
    this.requestJump();
  }

  stepMove(dt) {
    const p = this.player;
    const m = this.move;
    // The dash pushes the lens wide, then eases it back.
    if (m.baseFov) {
      const target = m.state === 'dash' ? m.dashFov : m.baseFov;
      if (Math.abs(this.camera.fov - target) > 0.02) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, target, 9, dt);
        this.camera.updateProjectionMatrix();
      } else {
        this.camera.fov = target;
        this.camera.updateProjectionMatrix();
        if (m.state !== 'dash') m.baseFov = 0;
      }
    }
    if (m.state === 'run') return;
    m.t -= dt;
    // Every move is invincible. A roll also keeps a low profile, so it ducks
    // the same bars that a slide ducks.
    p.invuln = Math.max(p.invuln, 0.12);
    // A move keeps the Puffle solid on screen: it is not a hit.
    p.hitFlash = 0;
    if (m.state !== 'dash') p.slide = Math.max(p.slide, 0.12);
    // A roll jump comes back down into the roll.
    if (m.state === 'rollJump' && p.grounded) {
      m.state = 'roll';
      m.t = Math.max(m.t, MOVE_ROLL.duration * 0.6);
    }
    if (m.t <= 0) {
      m.state = 'run';
      m.t = 0;
    }
    // Speed lines: short bright streaks that fly past during a dash.
    if (m.state === 'dash') {
      this.speedLineT -= dt;
      if (this.speedLineT <= 0) {
        this.speedLineT = 0.045;
        this.particles.burst(p.x + (Math.random() - 0.5) * 1.6, p.y + 0.4 + Math.random() * 0.7, p.z + 0.4, 2, {
          colors: [0xffffff, 0xd8f6ff],
          speed: 7,
          size: 0.22,
          life: 0.26,
          gravity: 0,
        });
      }
    }
  }

  /** Touch a launcher on the track: charge, fly, then land on the next stretch. */
  enterLaunchRide(entrance) {
    const p = this.player;
    const c = this.launchRide;
    if (c.active) return;
    c.kind = entrance && entrance.launchKind ? entrance.launchKind : 'cannon';
    c.cfg = RIDES[c.kind] || RIDES.cannon;
    c.active = true;
    c.phase = 'charge';
    c.t = 0;
    c.credit = 0;
    c.loot = { coins: 0, gems: 0 };
    c.fov = this.camBaseFov || this.camera.fov;
    // The lens pulls in while the launcher charges, then kicks wide on firing.
    c.chargeFov = Math.max(48, c.fov - 7);
    c.airFov = Math.min(112, Math.max(90, c.fov + c.cfg.lens));
    c.airFovKick = Math.min(118, c.airFov + 12);
    c.kick = 0;
    c.chargeBurst = false;
    c.landT = 0;
    p.invuln = c.cfg.charge + c.cfg.air + RIDE_RECOVER;
    // The airborne spin gives the flight its tumble for free.
    this.move.state = 'spin';
    this.move.t = c.cfg.charge + c.cfg.air;
    this.shake = Math.max(this.shake, 0.3);
    this.audio.play('jump', { rate: c.kind === 'bungee' ? 1.15 : 0.55, gain: 1 });
    this.ui.toast(c.cfg.name + '!', 'good');
    // The multipliers are on the HUD for the whole ride, not only at the end.
    this.ui.showRide({
      name: c.cfg.name,
      miles: c.cfg.miles,
      airCoin: c.cfg.airCoin,
      airGem: c.cfg.airGem,
    });
    this.particles.burst(p.x, p.y + 0.7, p.z, 30, {
      colors: [0xff8fc2, 0xffd36e, 0x8ff0ff, 0x8ff0a8, 0xc6a8ff],
      speed: 5.5,
      size: 0.85,
      life: 0.95,
      gravity: -1,
    });
    // A line of air loot along the arc, so the flight pays out.
    const lane = entrance && entrance.lane !== null ? entrance.lane : 0;
    c.lane = lane;
    const coins = c.kind === 'catapult' ? 16 : 14;
    for (let i = 0; i < coins; i += 1) {
      const s = p.s + 7 + i * 3.6;
      const y = 1.2 + Math.sin((i / (coins - 1)) * Math.PI) * c.cfg.height;
      this.world.addPickup(i % 5 === 4 ? 'gem' : 'coin', s, lane, y);
    }
  }

  /** The ride: a charge, the flight, a bounce and back to the run. */
  stepLaunchRide(dt) {
    const p = this.player;
    const c = this.launchRide;
    c.t += dt;
    p.invuln = Math.max(p.invuln, 0.2);
    const runSpeed = BASE_SPEED + Math.min(MAX_SPEED - BASE_SPEED, this.distance / 300);
    if (c.phase === 'charge') {
      // Anticipation: crouch, rumble, and pull the lens in before the shot.
      const k = Math.min(1, c.t / c.cfg.charge);
      this.squash = 0.72 + 0.05 * Math.sin(c.t * 46) * k;
      this.shake = Math.max(this.shake, 0.04 + 0.16 * k * k);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, c.chargeFov ?? c.fov - 7, 9, dt);
      this.camera.updateProjectionMatrix();
      // Sparks pull in toward the Puffle, so the charge reads on screen.
      if (Math.random() < dt * 55) {
        const a = Math.random() * Math.PI * 2;
        const r = 1.8 + Math.random() * 1.4;
        this.particles.spawn(
          p.x + Math.cos(a) * r,
          p.y + 0.3 + Math.random() * 1.2,
          p.z + Math.sin(a) * r,
          -Math.cos(a) * 3.2,
          0.6,
          -Math.sin(a) * 3.2,
          Math.random() < 0.5 ? 0xffffff : this.world.biome.crystal,
          0.38,
          0.3,
          0.35,
          0.9
        );
      }
      if (c.t >= c.cfg.charge) {
        c.phase = 'air';
        c.t = 0;
        c.kick = 1;
        this.squash = 1.34;
        this.shake = Math.max(this.shake, 0.82);
        this.audio.play('jump', { rate: 0.45, gain: 1 });
        this.audio.play('jump', { rate: 1.25, gain: 0.55 });
        this.particles.burst(p.x, p.y + 0.25, p.z, 44, {
          colors: [0xffffff, 0xffd6ee, 0xffd36e, 0x8ff0ff, this.world.biome.crystal],
          speed: 8.5,
          size: 1.05,
          life: 0.9,
          gravity: -2.2,
        });
        this.camera.fov = Math.min(120, (c.airFovKick ?? 100) + 4);
        this.camera.updateProjectionMatrix();
      }
      return;
    }
    if (c.phase === 'air') {
      // The flight runs faster than the feet do, and the lane stays steerable.
      p.s += runSpeed * c.cfg.pace * dt;
      // The flight's distance multiplier earns its extra metres here, then the
      // landing hands them to the run in one readable block.
      c.credit += runSpeed * c.cfg.pace * dt * (c.cfg.miles - 1);
      this.distance = p.s - RUN_START_S + this.rideCredit;
      p.lanePos = THREE.MathUtils.damp(p.lanePos, p.lane * LANE_W, 9, dt);
      this.syncPlayer();
      const ground = this.world.groundHeight(p.s, p.lanePos);
      const t = Math.min(1, c.t / c.cfg.air);
      p.y = ground + Math.sin(Math.PI * t) * c.cfg.height * (1 - 0.15 * t);
      p.vy = 0;
      p.grounded = false;
      // Lens kicks wide at the blast, then eases down as the arc tops out.
      const fovTarget = t < 0.22
        ? (c.airFovKick ?? c.airFov ?? 90)
        : THREE.MathUtils.lerp(c.airFovKick ?? c.airFov ?? 90, (c.airFov ?? 90) - 4, Math.min(1, (t - 0.22) / 0.35));
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, fovTarget, 9, dt);
      this.camera.updateProjectionMatrix();
      // Air streaks and puff trail, so the speed of the flight reads.
      if (Math.random() < dt * 46) {
        this.particles.burst(p.x + (Math.random() - 0.5) * 1.4, p.y - 0.2 + Math.random() * 0.7, p.z + 0.4, 2, {
          colors: [0xffffff, 0xffd6ee, 0xbfe9ff],
          speed: 1.8,
          size: 0.5,
          life: 0.5,
          gravity: 0.2,
        });
      }
      if (Math.random() < dt * 18) {
        this.particles.spawn(p.x, p.y + 0.2, p.z, 0, 0, 0, 0xffffff, 0.55, 0.28, 1.3, 1);
      }
      this.shake = Math.max(this.shake, 0.08 * (1 - t));
      this.collectPickups();
      if (c.t >= c.cfg.air) {
        c.phase = 'land';
        c.t = 0;
        c.landT = 0;
        this.ui.hideRide();
        // Pay the flight bonus once, as a round number, so the score reads.
        const bonus = Math.round(c.credit);
        const loot = c.loot || { coins: 0, gems: 0 };
        c.credit = 0;
        c.loot = { coins: 0, gems: 0 };
        if (bonus >= 1 || loot.coins > 0 || loot.gems > 0) {
          this.rideCredit += Math.max(0, bonus);
          this.distance = p.s - RUN_START_S + this.rideCredit;
          // One card shows the whole flight: distance, coins and gems.
          this.ui.showFlight({
            name: c.cfg.name,
            distance: Math.max(0, bonus),
            coins: loot.coins,
            gems: loot.gems,
          });
        }
        this.squash = 1.26;
        this.shake = Math.max(this.shake, 0.42);
        this.particles.burst(p.x, p.y + 0.15, p.z, 26, {
          colors: [0xffffff, 0xffd6ee, 0x8ff0ff, 0xffd36e],
          speed: 4.2,
          size: 0.72,
          life: 0.6,
          gravity: -1.8,
        });
      }
      return;
    }
    // Landing: a springy little settle, then the run goes on.
    p.s += runSpeed * dt;
    this.distance = p.s - RUN_START_S + this.rideCredit;
    this.syncPlayer();
    const ground = this.world.groundHeight(p.s, p.lanePos);
    const lt = Math.min(1, c.t / RIDE_RECOVER);
    p.y = ground + Math.abs(Math.sin(lt * Math.PI * 2)) * 0.2 * (1 - lt);
    p.grounded = lt > 0.5;
    p.vy = 0;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, c.fov, 11, dt);
    this.camera.updateProjectionMatrix();
    if (c.t >= RIDE_RECOVER) {
      p.y = ground;
      p.grounded = true;
      c.active = false;
      c.phase = 'run';
      this.camera.fov = c.fov;
      this.camera.updateProjectionMatrix();
      this.move.state = 'run';
      this.move.t = 0;
    }
  }

  requestDive() {
    if (this.state === 'playing') this.diveQueued = true;
  }

  setDragSteer() {
    /* Lane changes are discrete; kept for API compatibility. */
  }

  /** One swipe: x = lane/turn direction, y = -1 jump, +1 slide. */
  swipe(x, y) {
    if (this.state !== 'playing') return;
    if (x) this.changeLane(x);
    if (y < 0) {
      // Two swipes up in quick succession are the double jump: the first
      // swipe jumps, the second one jumps again in the air.
      // A double swipe up on the ground is remembered: the first swipe jumps,
      // the second one jumps again a moment later in the air.
      const now = this.runTime || 0;
      const twice = now - (this.lastUpSwipe || -9) < 0.42;
      this.lastUpSwipe = now;
      if (twice) {
        // A double swipe up is the double jump. On the ground the first swipe
        // already jumped, so the second jump comes a moment later.
        if (this.player.grounded) this.pendingJumps = 1;
        else this.requestJump();
        return;
      }
      // A swipe up out of a roll becomes a roll jump.
      if (!this.startMove('rollJump')) this.requestJump();
    } else if (y > 0) {
      // In the air a swipe down is the ground slam; on the ground it is a
      // roll that ducks like a slide when it cannot roll.
      if (!this.player.grounded) {
        this.slamQueued = true;
        return;
      }
      if (!this.startMove('roll')) this.requestSlide();
      this.diveQueued = true;
    }
  }

  /**
   * The ability button: the chosen Puffle's element move. Each has a short
   * effect and a cooldown, so it is a decision, not a button to hold.
   */
  useAbility() {
    if (this.state !== 'playing' || this.abilityCd > 0) return false;
    this.abilityCd = 6;
    this.abilityT = 1.6;
    const p = this.player;
    const rollingSkill = this.world.courseMode === 'rolling'
      ? biomeRollingSkillForBiome(this.world.biome?.id)
      : null;
    const say = (text) => this.ui.toast(
      rollingSkill ? `${text} · ${rollingSkill.name}` : text,
      'good',
    );
    switch (this.ability) {
      case 'fire':
        this.fireT = 2.4;
        this.power.roll = Math.max(this.power.roll, 1.4);
        say('FIRE DASH');
        break;
      case 'ice':
        this.slowT = Math.max(this.slowT, 2.6);
        say('FREEZE');
        break;
      case 'electric':
        this.electricT = 2.2;
        p.invuln = Math.max(p.invuln, 1.4);
        say('LIGHTNING BOOST');
        break;
      case 'nature':
        this.power.megaCoin = Math.max(this.power.megaCoin, 4);
        say('COIN GROWTH');
        break;
      case 'shadow':
        this.phaseT = 3.2;
        say('PHASE');
        break;
      default: {
        // Rainbow: one built-in power at random.
        const picks = ['shield', 'boost', 'magnet', 'doubleRewards', 'slowmo', 'glide'];
        const pickKind = picks[Math.floor(Math.random() * picks.length)];
        this.power[pickKind] = Math.max(this.power[pickKind] || 0, 5);
        say('RAINBOW · ONE POWER!');
      }
    }
    this.audio.play('jump', { rate: 1.5, gain: 0.7 });
    this.particles.burst(p.x, p.y + 0.5, p.z, 20, {
      colors: [0xffffff, 0xffd6ee, 0x8fe6ff, 0xffd34a],
      speed: 4,
      size: 0.8,
      life: 0.6,
      gravity: -1,
    });
    // Rolling Rush adds a biome signature to the existing Puffle ability.
    // This is presentation-only: the elemental ability's gameplay values,
    // cooldown, movement and collision behavior remain unchanged.
    if (rollingSkill) {
      this.particles.burst(p.x, p.y + 0.65, p.z, 14, {
        colors: rollingSkill.colors,
        speed: rollingSkill.speed,
        size: 0.72,
        life: 0.72,
        gravity: -0.35,
      });
    }
    return true;
  }

  /** Open a mystery box: one good thing, picked at random. */
  openMystery() {
    const roll = Math.random();
    let gain = 0;
    const say = (text) => this.ui.toast(text, 'good');
    if (roll < 0.3) {
      gain = 40 + Math.floor(Math.random() * 60);
      this.coins += gain;
      say(`MYSTERY BOX · +${gain} STARS`);
    } else if (roll < 0.55) {
      this.blossoms += 2;
      gain = 2;
      say('MYSTERY BOX · +2 CRYSTALS');
    } else if (roll < 0.75) {
      const kinds = ['magnet', 'shield', 'boost', 'slowmo', 'doubleRewards'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      this.power[kind] = Math.max(this.power[kind] || 0, 8);
      say('MYSTERY BOX · A POWER!');
    } else if (roll < 0.9) {
      this.save.d.keys = (this.save.d.keys || 0) + 1;
      this.save.persist();
      say('MYSTERY BOX · +1 KEY');
    } else {
      // Five fragments make a rare egg, so a box can always be worth the grab.
      const have = (this.save.d.eggFragments || 0) + 1;
      this.save.d.eggFragments = have;
      if (have >= 5) {
        this.save.d.eggFragments = 0;
        this.save.addEgg('rare');
        say('5 EGG FRAGMENTS · RARE EGG!');
      } else {
        say(`MYSTERY BOX · EGG FRAGMENT ${have}/5`);
      }
    }
    this.save.d.boxesOpened = (this.save.d.boxesOpened || 0) + 1;
    // The box counts as a pickup, so it pays points and the combo.
    this.addCombo();
    this.pickupPoints += 50 * this.mult;
    this.announceMissions(this.save.missionProgress('pickups', 1));
    this.ui.refreshWallet?.(this.save.d);
    this.power.mysteryBox = 0;
    const p = this.player;
    this.particles.burst(p.x, p.y + 0.6, p.z, 26, {
      colors: [0xffd34a, 0xb08bff, 0x8fe6ff, 0xffffff],
      speed: 4.5,
      size: 0.9,
      life: 0.8,
      gravity: -1,
    });
    this.audio.play('coin', { rate: 1.3, gain: 0.9 });
  }

  changeLane(dir) {
    if (this.state !== 'playing' || !dir) return;
    // A deliberate lane change wins over the pointer for this frame.
    this.follow.active = false;
    const p = this.player;
    this.signalTurn(dir);
    if (this.mode === 'zip' && !this.zipOff) return;
    if (this.mode === 'cart') {
      this.cartLean = dir;
      return;
    }
    const laneLimit = (this.world.laneCount - 1) / 2;
    const next = THREE.MathUtils.clamp(p.lane + dir, -laneLimit, laneLimit);
    if (next === p.lane) return;
    p.lane = next;
    this.laneLean = dir;
    this.audio.play('jump', { rate: 1.7, gain: 0.22 });
    this.particles.burst(p.x, p.y + 0.2, p.z, 6, {
      colors: [0xffffff, 0xffd6ee],
      speed: 1.5,
      size: 0.4,
      life: 0.32,
      gravity: -1,
    });
  }

  /** Arm a corner swipe if a matching corner is coming up. */
  signalTurn(dir) {
    if (this.state !== 'playing') return;
    const up = this.world.upcomingTurn(this.player.s);
    if (!up || up.dir !== dir) return;
    if (up.dist < -1 || up.dist > 23) return;
    this.turnArmed = dir;
    this.turnArmedT = Math.max(0.5, Math.min(1.6, (up.dist + 8) / Math.max(4, this.player.speed)));
  }

  setSteer(dir, on) {
    if (dir === 'left') this.input.left = on;
    if (dir === 'right') this.input.right = on;
    if (on) this.changeLane(dir === 'left' ? -1 : 1);
  }

  /**
   * Finger / mouse follow steering. `nx` is the pointer position across the
   * play area: -1 is the left edge, 0 the middle, 1 the right edge.
   */
  followTo(nx) {
    if (this.state !== 'playing') return;
    const clamped = THREE.MathUtils.clamp(Number(nx) || 0, -1, 1);
    const laneLimit = (this.world.laneCount - 1) / 2;
    this.follow.active = true;
    this.follow.target = clamped * laneLimit * LANE_W;
  }

  /** Let go: the Puffle eases into whichever lane it is closest to. */
  releaseFollow() {
    if (!this.follow.active) return;
    this.follow.active = false;
    const p = this.player;
    const laneLimit = (this.world.laneCount - 1) / 2;
    p.lane = THREE.MathUtils.clamp(Math.round(p.lanePos / LANE_W), -laneLimit, laneLimit);
  }

  /** Adjustable follow speed: how quickly the Puffle catches the pointer. */
  setFollowSpeed(speed) {
    const next = Number(speed);
    if (Number.isFinite(next)) this.follow.speed = THREE.MathUtils.clamp(next, 2, 30);
    return this.follow.speed;
  }

  deployBoard() {
    if (this.state !== 'playing' || this.board.active || this.board.used) return;
    this.board.active = true;
    this.board.t = 12;
    this.board.used = true;
    if (this.boardMesh) this.boardMesh.visible = true;
    this.ui.toast('PETAL BOARD', 'good');
    this.ui.setHud({
      coins: this.coins,
      blossoms: this.blossoms,
      score: this.score,
      mult: this.mult,
      dist: Math.floor(this.distance),
      board: 'active',
    });
    this.audio.play('jump', { rate: 0.9, gain: 0.8 });
    this.particles.burst(this.player.x, this.player.y + 0.2, this.player.z, 18, {
      colors: [0xffb3d4, 0xffffff, 0xffd36e],
      speed: 3,
      size: 0.8,
      life: 0.7,
      gravity: -2,
    });
    this.announceMissions(this.save.missionProgress('board', 1));
  }

  /**
   * Desktop-preview controls. Never bound in the shipped mobile build, where
   * steering, jump, slide and the special live on the touch controls.
   */
  /** Escape and P pause or resume; Enter starts on the title and after death. */
  bindMenuKeys() {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === 'escape' || k === 'p') {
        this.togglePause();
        return;
      }
      if (k === 'enter') {
        if (this.state === 'title') this.start();
        else if (this.state === 'dead' && this.overShown) this.start();
      }
    });
  }

  bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') {
        e.preventDefault();
        if (!e.repeat) this.changeLane(-1);
      } else if (k === 'arrowright' || k === 'd') {
        e.preventDefault();
        if (!e.repeat) this.changeLane(1);
      } else if (k === ' ' || k === 'arrowup' || k === 'w') {
        e.preventDefault();
        if (e.repeat) return;
        if (this.state === 'playing') {
          if (!this.startMove('rollJump')) this.requestJump();
        } else if (this.state === 'title') this.start();
        else if (this.state === 'dead' && this.overShown) this.start();
      } else if (k === 'arrowdown' || k === 's') {
        e.preventDefault();
        if (!e.repeat && !this.startMove('roll')) this.requestSlide();
      } else if (k === 'shift') {
        e.preventDefault();
        if (!e.repeat) this.startMove('dash');
      } else if (k === 'b') {
        this.deployBoard();
      } else if (k === 'f') {
        this.useSpecial();
      } else if (k === 'e') {
        e.preventDefault();
        if (!e.repeat) this.activateDash();
      } else if (k === 'q') {
        e.preventDefault();
        if (!e.repeat) this.speedBoost();
      }
    });

    window.addEventListener('blur', () => {
      this.input.left = false;
      this.input.right = false;
    });
  }

  bindVisibility() {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'playing') this.togglePause();
    });
  }

  /** Dash Mode: a 5-second burst at double speed, from the rolling runner. */
  activateDash() {
    if (this.state !== 'playing') return;
    this.dashModeT = 5;
    this.ui.toast('DASH MODE!', 'good');
  }

  /** Speed boost: +8 speed for 3 seconds, from the roller rush controller. */
  speedBoost() {
    if (this.state !== 'playing') return;
    this.speedBoostT = 3;
    this.ui.toast('SPEED BOOST!', 'good');
  }

  /* ── update ────────────────────────────────────────────────── */

  update(dt) {
    this.time += dt;

    if (this.state === 'playing') this.step(dt);
    else if (this.state === 'launching') this.stepLaunch(dt);
    else if (this.state === 'title') this.stepTitle(dt);
    else if (this.state === 'dead') this.stepDead(dt);

    this.world.update(this.player.s);
    this.stepGhost(dt);
    this.world.animate(dt, this.time);
    this.applyVisual(dt);
    this.updateShadow();
    this.updateCamera(dt);
    this.particles.update(dt);

    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 1.8);
    if (this.padCd > 0) this.padCd = Math.max(0, this.padCd - dt);
    if (this.rescueCd > 0) this.rescueCd = Math.max(0, this.rescueCd - dt);
    if (this.mintGiftCd > 0) this.mintGiftCd = Math.max(0, this.mintGiftCd - dt);
  }

  syncPlayer() {
    const p = this.player;
    const f = this.world.frameAt(p.s);
    p.faceYaw = f.yaw;
    p.x = f.x + f.right[0] * p.lanePos;
    p.z = f.z + f.right[1] * p.lanePos;
  }

  stepTitle(dt) {
    const p = this.player;
    p.s = RUN_START_S;
    p.lane = 0;
    p.lanePos = 0;
    p.y = 0;
    p.vy = 0;
    p.grounded = true;
    p.speed = BASE_SPEED;
    this.distance = 0;
    this.rideCredit = 0;
    this.syncPlayer();
    this.yaw = Math.sin(this.time * 0.5) * 0.16;
    this.lean = Math.sin(this.time * 1.3) * 0.03;
    this.squash = 1 + Math.sin(this.time * 2.1) * 0.02;
    this.sparkleT -= dt;
    if (this.sparkleT <= 0) {
      this.sparkleT = 0.18;
      const side = Math.random() < 0.5 ? -1 : 1;
      this.particles.spawn(
        p.x + side * (0.7 + Math.random() * 1.0),
        0.2 + Math.random() * 1.4,
        p.z + 0.3 + Math.random() * 0.5,
        0,
        0.3,
        0.08,
        Math.random() < 0.5 ? 0xffd6ee : 0xfff0b8,
        0.2 + Math.random() * 0.2,
        1.2,
        0.6,
        1.0
      );
    }
  }

  step(dt) {
    const p = this.player;
    if (this.plinkoNextS != null && p.s > this.plinkoNextS) {
      this.plinkoNextS += 1200;
      this.triggerInRunPlinko();
      return;
    }
    if (this.launchRide.active) {
      this.stepLaunchRide(dt);
      return;
    }
    this.runTime += dt;
    this.tickRealm(dt);
    this.stepMove(dt);
    this.pollenTick = Math.max(0, this.pollenTick - dt);
    this.candyBurstTick = Math.max(0, this.candyBurstTick - dt);

    for (const k of Object.keys(this.power)) {
      if (this.power[k] > 0) this.power[k] = Math.max(0, this.power[k] - dt);
    }
    // A mystery box every 220 m: pick it up for a random prize.
    this.mysteryNextS ??= 140;
    if (p.s > this.mysteryNextS) {
      this.mysteryNextS += 220;
      const lane = Math.floor(Math.random() * 3) - 1;
      this.world.addPickup('mystery', p.s + 26, lane, 1.15);
    }
    if (this.power.freeze > 0) this.slowT = Math.max(this.slowT, 0.05);
    if (this.power.invisible > 0) p.invuln = Math.max(p.invuln, 0.15);
    if (this.power.radio > 0) this.world.clearAhead(p.s - 1, 8);
    if (this.power.rocket > 0) {
      this.world.clearAhead(p.s - 1, 4);
      p.invuln = Math.max(p.invuln, 0.1);
    }
    if (this.power.candyBurst > 0 && this.candyBurstTick <= 0) {
      this.candyBurstTick = 1.6;
      const lane = p.lane;
      for (let row = 0; row < 3; row++) {
        this.world.addPickup('coin', p.s + 7 + row * 2.2, lane, 1.05);
      }
      this.particles.burst(p.x, p.y + 0.7, p.z, 7, {
        colors: [0xff79b8, 0x70dfff, 0xffd65c],
        speed: 2.2,
        size: 0.55,
        life: 0.55,
        gravity: -1,
      });
    }
    if (this.board.active) {
      this.board.t -= dt;
      if (this.board.t <= 0) {
        this.board.active = false;
        if (this.boardMesh) this.boardMesh.visible = false;
      }
    }

    // Perfect landing: the button or finger is still down as the Puffle comes
    // in to land, so the boost is given before the touchdown is resolved.
    // The press that starts the jump counts too, so a quick jab works; a
    // finger still down as the Puffle comes down always counts.
    if (this.abilityT > 0) this.abilityT = Math.max(0, this.abilityT - dt);
    if (this.abilityCd > 0) this.abilityCd = Math.max(0, this.abilityCd - dt);
    if (this.phaseT > 0) this.phaseT = Math.max(0, this.phaseT - dt);
    if (this.electricT > 0) this.electricT = Math.max(0, this.electricT - dt);
    if (this.fireT > 0) this.fireT = Math.max(0, this.fireT - dt);
    // An activated ability paints the Puffle in its element colour for a moment.
    if (this.abilityT > 0 && this.puffle?.material) {
      // The built-in Puffle skins glow through their own face material.
      const glowMat = this.puffle.faceMat || this.puffle.material;
      glowMat?.emissive?.set(this.abilityGlow[this.ability] || 0xffffff);
      if (glowMat && glowMat.emissiveIntensity !== undefined) {
        glowMat.emissiveIntensity = Math.max(glowMat.emissiveIntensity || 0, 0.3 * this.abilityT);
      }
    }
    // Ground slam: every low hazard in the lane, both sides of the landing
    // spot, breaks for a moment after the slam.
    if (this.slamT > 0) {
      this.slamT = Math.max(0, this.slamT - dt);
      const pl = this.player;
      if (pl.grounded) {
        for (const o of this.world.obstacles) {
          if (o.cleared || o.kind === 'pit' || o.height > 1.5) continue;
          const ds = o.s - pl.s;
          if (ds > 2.6 || ds < -2.6) continue;
          if (o.lane !== null && Math.abs(o.lane * LANE_W - pl.lanePos) > LANE_W * 0.7) continue;
          this.smash(o);
        }
      }
    }
    if (this.pendingJumps > 0) {
      this.pendingJumps -= 1;
      this.jumpQueued = true;
    }
    let speed = BASE_SPEED + Math.min(MAX_SPEED - BASE_SPEED, this.distance / 300);
    if (this.save.d.rushMode) speed *= RUSH_MODE.speed;
    if (this.boostT > 0) {
      this.boostT = Math.max(0, this.boostT - dt);
      speed *= 1.12;
    }
    if (this.ability === 'electric' && this.electricT > 0) speed *= 1.1;
    if (this.ability === 'fire' && this.fireT > 0) speed *= 1.08;
    if (this.skill === 'Speed Dash') speed *= 1.05;
    // The realm's native Puffle runs at its own pace.
    if (this.realmSkill) speed *= this.realmSkill.speed || 1;
    // A written level runs at the pace set in its own plan.
    if (this.world.planSpeed && this.world.planSpeed !== 1) speed *= this.world.planSpeed;
    if (this.power.boost > 0) speed *= 1.2;
    if (this.power.rainbowDash > 0) speed *= 1.22;
    if (this.power.dash > 0) speed *= 1.1;
    if (this.power.rocket > 0) speed *= 1.5;
    if (this.power.roll > 0) speed *= 1.25;
    if (this.fever.active) speed *= FEVER.speed;
    // A Sonic Rush roll bursts the pace, then eases back to the run speed.
    if (this.rushRoll && this.rushRoll > 1.001) speed *= this.rushRoll;
    if (this.move.state === 'roll') speed *= MOVE_ROLL.speed;
    // The dash lifts the run to the top speed and no further.

    else if (this.move.state === 'rollJump') speed *= MOVE_ROLL_JUMP.boost;
    if (this.power.freeze > 0) speed *= 0.6;
    if (this.power.slowmo > 0) speed *= 0.62;
    if (this.chocoSlideT > 0) {
      this.chocoSlideT -= dt;
      speed *= 1.22;
    }
    if (this.mintRushT > 0) {
      // A mint spike leaves you sprinting: the longer the rush, the faster.
      this.mintRushT -= dt;
      speed *= 1.18 + Math.min(0.34, this.mintRushT * 0.07);
    }
    if (this.padRide) speed *= this.padRide.kind === 'coaster' ? 1.42 : 1.3;
    if (this.zipRide.active) speed *= 1.6;
    if (this.power.sonic > 0) {
      // It builds: the longer the zoom runs, the faster it gets.
      const ramp = 1 - Math.min(1, this.power.sonic / (POWERUPS.sonic.duration || 12));
      speed *= 1.08 + ramp * 0.85;
    }
    if (this.mode === 'zip' && !this.zipOff) speed *= 1.5;
    else if (this.mode === 'cart') speed *= 1.18;
    else if (this.mode === 'water') speed *= this.cap === 'tide' ? 1.22 : 1.06;
    // Rolling builds pace: the faster you roll, the faster you leave the level.
    if (this.power.roll > 0 || ROLL_LEVELS.has(this.world.biome.id)) speed *= 1.2;
    // The dash adds pace after every run boost, so it still bites far into a
    // level. Its own speed is the ceiling, which keeps the track readable.
    if (this.move.state === 'dash') speed = Math.max(speed, MOVE_DASH.speed);
    // Dash Mode: 5 seconds at double speed.
    if (this.dashModeT > 0) {
      this.dashModeT = Math.max(0, this.dashModeT - dt);
      speed *= 2;
    }
    if (this.speedBoostT > 0) {
      this.speedBoostT = Math.max(0, this.speedBoostT - dt);
      speed += 8;
    }
    if (this.slowT > 0) {
      this.slowT -= dt;
      speed *= 0.66;
    }
    // A stage with low gravity runs a little slower through the air, like the
    // plan's floaty cosmos: the long hop stays easy to steer.
    if (this.stage && !p.grounded) speed *= Math.min(1, 1 + (this.stage.gravity + 44) / 120);
    p.speed = speed;
    // The fastest speed of the run, saved with the leaderboard entry.
    this.topSpeed = Math.max(this.topSpeed || 0, speed);

    const prevS = p.s;
    p.s += speed * dt;
    this.distance = p.s - RUN_START_S + this.rideCredit;

    const nextMode = this.world.modeAt(p.s);
    if (nextMode !== this.mode) this.enterMode(nextMode);

    // A split trail: two decks and a chasm, so pick a side before it opens.
    const pieceNow = this.world.pieceAt(p.s);
    if (pieceNow?.split) {
      if (!pieceNow.announced) {
        pieceNow.announced = true;
        this.ui.toast('SPLIT PATH · ROTATOR WILL LIFT YOU', 'good');
      }
      this.stepSplitAssist(pieceNow, dt);
    }

    // Keep lane changes snappy so hazards are readable at runner speed.
    if (this.zipRide.active) this.stepZipRide(dt);
    // Follow steering glides toward the pointer; otherwise lanes stay discrete.
    const following = this.follow.active && !this.zipRide.active && this.mode !== 'cart';
    if (following) {
      p.lanePos = THREE.MathUtils.clamp(
        THREE.MathUtils.damp(p.lanePos, this.follow.target, this.follow.speed, dt),
        -((this.world.laneCount - 1) / 2) * LANE_W,
        ((this.world.laneCount - 1) / 2) * LANE_W
      );
      const laneLimit = (this.world.laneCount - 1) / 2;
      p.lane = THREE.MathUtils.clamp(Math.round(p.lanePos / LANE_W), -laneLimit, laneLimit);
      const drift = THREE.MathUtils.clamp((this.follow.target - p.lanePos) * 1.4, -1.3, 1.3);
      this.steer = THREE.MathUtils.damp(this.steer, drift, 10, dt);
    } else {
      p.lanePos = THREE.MathUtils.damp(p.lanePos, p.lane * LANE_W, this.cap === 'gale' ? 30 : 17, dt);
      this.steer = THREE.MathUtils.damp(this.steer, (p.lanePos - p.lane * LANE_W) * 2.4, 10, dt);
    }

    // corners
    const crossed = this.world.crossedCorner(prevS, p.s);
    if (crossed) {
      if (this.turnArmed === crossed.turn) {
        this.turnArmed = 0;
        this.turnArmedT = 0;
        this.turnFlash = 0.5;
      } else {
        this.autoTurn(crossed);
      }
    }
    if (this.turnArmedT > 0) {
      this.turnArmedT -= dt;
      if (this.turnArmedT <= 0) this.turnArmed = 0;
    }
    this.showTurnHint(this.world.upcomingTurn(p.s));

    // vertical
    const zipRiding = (this.mode === 'zip' && !this.zipOff) || this.zipRide.active;
    const gliding = this.power.glide > 0;
    const jetting = this.power.jetpack > 0 && this.jumpHeld && !zipRiding;
    if (zipRiding) {
      const cableY = this.zipRide.active ? this.world.groundHeight(p.s) + ZIP_HEIGHT : 2.55;
      p.y = THREE.MathUtils.damp(p.y, cableY, 12, dt);
      p.vy = 0;
      p.grounded = false;
      p.jumps = 0;
      this.slideQueued = false;
      if (this.jumpQueued) {
        this.jumpQueued = false;
        if (this.zipRide.active) this.endZipRide();
        this.zipOff = true;
        this.ui.toast('DROP!', 'good');
        this.particles.burst(p.x, p.y + 0.2, p.z, 14, {
          colors: [0xffe9a8, 0xffffff, 0xffb3e0],
          speed: 3,
          size: 0.7,
          life: 0.6,
          gravity: -2,
        });
      }
    } else {
      if (this.jumpQueued) {
        this.jumpQueued = false;
        this.pendingJumps = 0;
        this.queuedJumpHold = this.jumpHeld;
        if (gliding) {
          p.vy = Math.max(p.vy, 4.5);
        } else if (p.grounded || p.jumps < this.maxJumps()) {
          p.vy = this.power.spring > 0 ? SPRING_V : this.jumpSpeed * (this.realmSkill?.jump || 1);
          p.grounded = false;
          p.jumps += 1;
          // A jump starts the perfect-landing hold: keep the finger or the
          // button down and the landing pays a momentum boost.
          this.heldSinceJump = !!this.jumpHeld;
          this.holdT = 0;
          p.slide = Math.min(p.slide, 0.1);
          this.squash = 1.14;
          this.audio.play('jump', { rate: 1 + Math.random() * 0.08, gain: 0.7 });
          this.particles.burst(p.x, p.y + 0.1, p.z, 7, {
            colors: [0xffffff, 0xffd6ee],
            speed: 1.7,
            size: 0.5,
            life: 0.42,
            gravity: -1,
          });
        }
      }

      if (gliding) {
        p.y = THREE.MathUtils.damp(p.y, 2.4, 6, dt);
        p.vy = 0;
        p.grounded = false;
        p.jumps = 1;
      } else if (jetting) {
        // Hover Jetpack: hold to thrust up, capped so the Puffle stays in the sky lane
        p.vy = Math.min(9.5, p.vy + GRAVITY * 1.7 * dt);
        p.y = Math.min(5.2, p.y + p.vy * dt);
        p.grounded = false;
        p.jumps = 0;
        if (Math.random() < dt * 40) {
          this.particles.burst(p.x, p.y + 0.1, p.z, 2, {
            colors: [0xff9f4a, 0xffe2a8],
            speed: 1.2,
            size: 0.4,
            life: 0.35,
            gravity: -2,
          });
        }
      } else if (this.power.tidalFloat > 0) {
        p.y = THREE.MathUtils.damp(p.y, 2.45, 9, dt);
        p.vy = 0;
        p.grounded = false;
        p.jumps = 1;
      } else if (!p.grounded) {
        p.vy -= this.gravity * (this.cap === 'glide' ? 0.72 : 1) * dt;
        p.y += p.vy * dt;
        const groundY = this.world.groundHeight(p.s, p.lanePos);
        if (p.y <= groundY) {
          p.y = groundY;
          p.grounded = true;
          p.jumps = 0;
          this.land();
          if (this.power.pogo > 0 && this.state === 'playing') {
            // Pogo Boots: the landing itself throws you back into the air.
            p.vy = JUMP_V * 0.85;
            p.grounded = false;
            p.jumps = 1;
            this.squash = 1.12;
          }
        }
      } else {
        p.y = this.world.groundHeight(p.s, p.lanePos);
      }
    }

    this.stepRide(dt);
    this.stepLavaRescue(dt);
    this.tickMountainZip();
    this.stepTreeSlide(dt);
    this.stepExtraPowers(dt);
    this.stepCap(dt);
    this.stepPadRide(dt);

    const ceiling = this.world.ceilingHeight(p.s);
    if (ceiling !== null) {
      // Matches the ~1.4 unit spirit (PUFFLE_SCALE in puffle.js) plus the
      // giant power-up's extra bulk, so jumps cannot clip cave roofs.
      const puffleHeight = this.power.giant > 0 ? 1.8 : 1.4;
      const ceilingLimit = ceiling - puffleHeight;
      if (p.y > ceilingLimit) {
        p.y = Math.max(this.world.groundHeight(p.s), ceilingLimit);
        if (p.vy > 0) p.vy = 0;
      }
    }

    // slide / dive under branches
    if (this.slideQueued) {
      this.slideQueued = false;
      if (p.grounded && p.slide <= 0 && !gliding) {
        // Sonic Rush roll: a burst of pace, a spin ball, and a low profile.
        p.slide = RUSH_ROLL.duration;
        this.rushRoll = RUSH_ROLL.burst;
        this.squash = 0.72;
        this.particles.burst(p.x, p.y + 0.4, p.z + 0.3, 12, {
          colors: [0x38bdf8, 0xa855f7, 0xffffff],
          speed: 3.2,
          size: 0.5,
          life: 0.45,
          gravity: -1,
        });
        this.particles.burst(p.x, p.y + 0.15, p.z, 8, {
          colors: [0xffffff, 0xffd6ee],
          speed: 1.8,
          size: 0.45,
          life: 0.4,
          gravity: -1,
        });
      }
    }
          if (this.diveQueued) {
      this.diveQueued = false;
      if (p.grounded && p.slide <= 0) {
        p.slide = 0.5;
        p.dive = 0.5;
      }
    }
    // Ground slam: a swipe down in the air drives the Puffle straight into the
    // ground and smashes every low hazard in the lane on the way.
    if (this.slamQueued) {
      this.slamQueued = false;
      if (!p.grounded) {
        p.vy = -24;
        this.slamLock = true;
        this.ui.toast('GROUND SLAM!', 'good');
        this.audio.play('jump', { rate: 0.55, gain: 0.8 });
      } else {
        this.requestDive();
      }
    }
    // Loop slides: the Puffle rides up into the candy loop and slides down
    // the far side in a slide pose.
    const loopPiece = this.world.pieceAt(p.s);
    if (loopPiece?.roller?.name === 'liquid-slide') {
      const liquid = loopPiece.liquid || this.world.liquidFor();
      if (this.slidePieceId !== loopPiece.id) {
        this.slidePieceId = loopPiece.id;
        this.ui.toast(`WATER SLIDE · ${String(liquid.name).toUpperCase()}`, 'good');
        this.audio.play('jump', { rate: 1.25, gain: 0.6 });
      }
      // Splash off the slide and onto the lens as the channel rolls over.
      this.splashTick -= dt;
      if (this.splashTick <= 0) {
        this.splashTick = 0.1;
        this.particles.burst(p.x, p.y + 0.35, p.z, 4, {
          colors: [liquid.splash, liquid.foam, 0xffffff],
          speed: 4.6,
          size: 0.55,
          life: 0.55,
          gravity: -6,
        });
        if (Math.random() < 0.45) {
          const cam = this.camera.position;
          this.particles.burst(
            cam.x + (Math.random() - 0.5) * 1.6,
            cam.y - 0.3,
            cam.z + (Math.random() - 0.5) * 1.6,
            2,
            { colors: [liquid.splash, liquid.foam], speed: 1.4, size: 0.5, life: 0.4, gravity: -3 }
          );
          this.ui.splash(`#${new THREE.Color(liquid.splash).getHexString()}`);
        }
      }
      this.shake = Math.max(this.shake, 0.06);
    }
    if (loopPiece?.roller?.lift) {
      if (this.liftPieceId !== loopPiece.id) {
        this.liftPieceId = loopPiece.id;
        this.ui.toast('HELICOPTER LIFT · TREE HOUSE AHEAD', 'good');
        this.audio.play('jump', { rate: 0.7, gain: 0.55 });
      }
    }
    if (loopPiece?.roller?.cave) {
      if (this.cavePieceId !== loopPiece.id) {
        this.cavePieceId = loopPiece.id;
        this.ui.toast('CAVE ROLL · STAY ON THE DECK', 'good');
        this.audio.play('jump', { rate: 0.6, gain: 0.5 });
      }
    }
    if (loopPiece?.roller?.wave) {
      if (this.wavePieceId !== loopPiece.id) {
        this.wavePieceId = loopPiece.id;
        this.ui.toast('WAVE SLIDE · RIDE THE CRESTS', 'good');
        this.audio.play('jump', { rate: 1.1, gain: 0.5 });
      }
    }
    if (loopPiece?.roller?.loop) {
      if (this.loopPieceId !== loopPiece.id) {
        this.loopPieceId = loopPiece.id;
        this.ui.toast('LOOP SLIDE · RIDE IT DOWN', 'good');
        this.audio.play('jump', { rate: 1.15, gain: 0.6 });
      }
      const slope = this.world.groundHeight(p.s + 0.5) - this.world.groundHeight(p.s - 0.5);
      if (slope < -0.2 && p.grounded) {
        p.slide = Math.max(p.slide, 0.2);
        if (Math.random() < dt * 20) {
          this.particles.burst(p.x, p.y + 0.15, p.z, 2, {
            colors: [0xffd36e, 0xffffff, 0xff9ecd],
            speed: 1.6,
            size: 0.4,
            life: 0.35,
            gravity: -1,
          });
        }
      }
    }
    if (p.slide > 0) p.slide = Math.max(0, p.slide - dt);
    // The roll burst falls back to a gentle roll speed, then to normal.
    if (p.slide > 0) {
      this.rushRoll = Math.max(RUSH_ROLL.floor, (this.rushRoll || 1) - dt * RUSH_ROLL.decay);
    } else {
      this.rushRoll = THREE.MathUtils.damp(this.rushRoll || 1, 1, 8, dt);
    }
    if (p.dive > 0) p.dive = Math.max(0, p.dive - dt);

    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);

    // combo decay
    if (this.comboT > 0) {
      this.comboT -= dt;
      if (this.comboT <= 0) {
        this.combo = 0;
        this.mult = 1;
      }
    }

    this.syncPlayer();
    this.collide();
    this.collectPickups();
    this.collectGates();
    // A full run has a finish line: cross it and the run ends with results.
    if (this.world.finishS && this.player.s >= this.world.finishS) this.finishRun();
    this.emitTrail(dt);
    this.emitPetals(dt);

    const pitFloor = -6;
    if (p.y < pitFloor) {
      this.startPetalFall();
      return;
    }

    if (this.specialCd > 0) this.specialCd = Math.max(0, this.specialCd - dt);

    this.wildT -= dt;
    if (this.wildT <= 0) {
      this.wildT = 210 + Math.random() * 90;
      this.catchWild();
    }

    if (this.skill === 'Frost Shield' && this.runTime < 3 && this.power.shield <= 0) {
      this.power.shield = 4;
      this.ui.setPowers(this.power);
    }

    // Holo Fever runs on its own clock: it fills in the HUD and bursts.
    const wasFever = this.fever.active;
    this.fever.update(dt);
    if (wasFever && !this.fever.active) this.ui.toast('FEVER OVER', '');
    // Gold coins during the fever, the realm's own coin colours after it.
    this.world.setFeverLook(this.fever.active);

    this.score =
      Math.floor(this.distance) * 4 + this.pickupPoints + this.gateCount * 250 + this.shards * 400;
    if (this.save.d.rushMode) this.score = Math.floor(this.score * RUSH_MODE.score);
    if (this.fever.active) this.score += this.pickupPoints;
    this.ui.setHud({
      coins: this.coins,
      gems: this.gems || 0,
      blossoms: this.blossoms,
      score: this.score,
      mult: this.mult,
      fever: this.fever ? this.fever.level : 0,
      feverOn: this.fever ? this.fever.active : false,
      dist: Math.floor(this.distance),
      speed: this.player.speed || 0,
      board: this.board.active ? 'active' : this.board.used ? 'used' : 'ready',
      powers: this.power,
      ability: this.ability,
      abilityCd: this.abilityCd,
      ...this.stageState(),
    });

    this.missionTick += dt;
    if (this.missionTick > 2) {
      this.missionTick = 0;
      this.announceMissions(
        this.save.missionProgress('distance', Math.floor(this.distance), { max: true })
      );
    }
  }

  maxJumps() {
    // Double swipe up: the second jump is an upgrade, and the Double Jump
    // power unlocks it for the run.
    if (this.doubleJumpUnlocked) return 999;
    if (this.power.infiniteJump > 0) return 999;
    const base = this.skill === 'Double Jump' || this.skill === 'Celestial Flight' ? 2 : 1;
    const withCap = this.cap === 'glide' ? Math.max(2, base) : base;
    return this.power.doubleJump > 0 ? withCap + 1 : withCap;
  }

  /** Swap between running, zip line, mine cart and rapids. */
  enterMode(next) {
    const prev = this.mode;
    if (next === 'water' && prev !== 'water') {
      this.faceSplat('water');
      this.ui.splash('#8fe8ff');
    }
    if (next === prev) return;
    this.mode = next;
    // The hop turn is the Puffle's own. The root carries the amount the pivot
    // is not already holding, so the two never cancel out.
    this.yaw = 0;
    this.puffle.root.rotation.y = Math.PI - (this.player?.faceYaw || 0);
    if (next === 'zip' || next === 'cart') this.follow.active = false;
    const p = this.player;
    if (next === 'zip') {
      this.zipOff = false;
      p.lane = 0;
      p.lanePos = 0;
      p.grounded = false;
      p.vy = 0;
      this.ui.toast('ZIP LINE · SWIPE UP TO DROP', 'good');
      this.audio.play('coin', { rate: 1.4, gain: 0.6 });
    } else if (next === 'cart') {
      p.lane = 0;
      p.lanePos = 0;
      this.ui.toast('MINE CART · HOLD ON', 'good');
      this.shake = Math.max(this.shake, 0.35);
      this.audio.play('jump', { rate: 0.8, gain: 0.7 });
    } else if (next === 'water') {
      this.ui.toast(`${this.world.liquidFor().name.toUpperCase()} RAPIDS · STEER!`, 'good');
      this.audio.play('jump', { rate: 1.2, gain: 0.5 });
      this.particles.burst(p.x, 0.2, p.z, 18, {
        colors: [0x8ff0ff, 0xffffff, 0x5fd8e8],
        speed: 3.4,
        size: 0.7,
        life: 0.7,
        gravity: -3,
      });
    } else if (prev === 'zip') {
      this.zipOff = false;
      p.grounded = false;
      p.vy = 0;
    }
  }

  land() {
    const p = this.player;
    const impact = Math.min(1, Math.abs(p.vy) / 12);
    // Perfect landing: a held finger or button on touchdown gives a short
    // speed boost and adds to the combo.
    if (this.heldSinceJump && this.jumpHeld) {
      this.boostT = Math.max(this.boostT || 0, 1.2);
      this.addCombo();
      this.pickupPoints += 60;
      this.ui.toast('PERFECT LANDING', 'good');
      this.particles.burst(p.x, p.y + 0.15, p.z, 16, {
        colors: [0xffffff, 0xfff0b8, 0x8fe6ff],
        speed: 3.4,
        size: 0.7,
        life: 0.6,
        gravity: -1,
      });
    }
    this.heldSinceJump = false;
    if (this.slamLock) {
      this.slamLock = false;
      for (const o of this.world.obstacles) {
        if (o.cleared || o.kind === 'pit' || o.height > 1.5) continue;
        const ds = o.s - p.s;
        if (ds > 2.2 || ds < -1.6) continue;
        if (o.lane !== null && Math.abs(o.lane * LANE_W - p.lanePos) > LANE_W * 0.6) continue;
        this.smash(o);
      }
      // A bigger slam hit: more sparks and a longer camera thud.
      this.particles.burst(p.x, p.y + 0.2, p.z, 40, {
        colors: [0xffffff, 0xffd6ee, 0xffd34a, 0x9cf6ff],
        speed: 7,
        size: 1,
        life: 0.6,
        gravity: -2,
      });
      this.shake = Math.max(this.shake, 0.55);
      this.audio.play('jump', { rate: 0.45, gain: 1 });
      p.grounded = true;
      p.vy = 0;
      return;
    }
    // Landing in the air cancels a queued extra jump: the double jump needs
    // an airborne swipe.
    this.pendingJumps = 0;
    p.vy = 0;
    this.squash = 1 - impact * 0.24;
    this.shake = Math.max(this.shake, impact * 0.16);
    if (impact > 0.35) {
      this.particles.burst(p.x, p.y + 0.08, p.z, 10, {
        colors: [0xffffff, 0xffd6ee, 0xd9f7e4],
        speed: 2.1,
        size: 0.55,
        life: 0.45,
        gravity: -1.5,
      });
    }
  }

  /**
   * Corners steer themselves. If the turn is not armed the Puffle simply takes
   * it: no fall, no missed turn, no lost run - in tunnels and on every level.
   */
  autoTurn(crossed) {
    const p = this.player;
    this.turnArmed = 0;
    this.turnArmedT = 0;
    this.turnFlash = 0.6;
    this.squash = 1.06;
    this.lean = crossed.turn * 0.45;
    this.ui.toast(crossed.turn < 0 ? 'AUTO TURN · LEFT' : 'AUTO TURN · RIGHT', 'good');
    this.audio.play('jump', { rate: 0.9, gain: 0.55 });
    this.particles.burst(p.x, p.y + 0.4, p.z, 12, {
      colors: [0xffd36e, 0xffffff, 0xff9ecd],
      speed: 2.6,
      size: 0.5,
      life: 0.5,
      gravity: -2,
    });
  }

  showTurnHint(up) {
    if (!this.turnEl) this.turnEl = document.getElementById('turnHint');
    const el = this.turnEl;
    if (!el) return;
    if (!up || this.state !== 'playing') {
      el.classList.add('hidden');
      return;
    }
    el.classList.remove('hidden');
    el.classList.toggle('left', up.dir < 0);
    el.classList.toggle('right', up.dir > 0);
    el.classList.toggle('near', up.dist < 9);
    el.classList.toggle('armed', this.turnArmed === up.dir);
    const label = el.querySelector('b');
    if (label) label.textContent = up.dir < 0 ? 'TURN LEFT' : 'TURN RIGHT';
  }

  collide() {
    const p = this.player;
    if (this.mode === 'zip' && !this.zipOff) return;
    if (this.lavaRescue || this.treeRide) return;
    // A spin clears everything inside its radius, so it also shields you.
    if (this.move.state === 'spin') {
      for (const o of this.world.obstacles) {
        if (o.cleared || o.kind === 'pit') continue;
        const ds = o.s - p.s;
        if (Math.abs(ds) > MOVE_SPIN.radius) continue;
        if (o.lane !== null && Math.abs(o.lane * LANE_W - p.lanePos) > MOVE_SPIN.radius) continue;
        this.smash(o);
      }
      return;
    }
    // A rolling ball breaks light obstacles instead of passing through them.
    if (this.move.state === 'roll' || this.move.state === 'rollJump') {
      for (const o of this.world.obstacles) {
        if (o.cleared || o.kind === 'pit' || o.height > 1.5) continue;
        const ds = o.s - p.s;
        if (ds > 0.85 || ds < -1.3) continue;
        if (o.lane !== null && Math.abs(o.lane * LANE_W - p.lanePos) > LANE_W * 0.52) continue;
        this.smash(o);
      }
      return;
    }
    if (p.invuln > 0) return;
    const heightAboveTrack = p.y - this.world.groundHeight(p.s, p.lanePos);
    for (const o of this.world.obstacles) {
      if (o.cleared) continue;
      // A launcher fires you up instead of blocking the lane.
      if (o.kind === 'launcher') {
        o.cleared = true;
        this.enterLaunchRide(o);
        continue;
      }
      const ds = o.s - p.s;
      if (ds > 0.85 || ds < -1.3) continue;
      if (o.lane !== null && Math.abs(o.lane * LANE_W - p.lanePos) > LANE_W * 0.52) continue;

      // Ember Cap: the first solid obstacle every couple of seconds is burned
      // away instead of ending the run.
      if (this.cap === 'ember' && this.capBurnT <= 0 && o.kind !== 'pit' && o.kind !== 'petal') {
        this.capBurnT = 2.2;
        this.smash(o);
        this.ui.toast('EMBER CAP · BURNED THROUGH', 'good');
        continue;
      }

      if (this.power.roll > 0 && o.kind !== 'pit') {
        this.smash(o);
        continue;
      }

      // Ride props are mounted from above: a gumball is easy to land on, a
      // chocolate bar has to be jumped onto.
      const rideHeight = o.kind === 'chocoBar' || o.kind === 'candyTaxi' ? o.height - 0.05 : o.height - 0.7;
      if (o.rideable && !this.ride && p.vy <= 0 && heightAboveTrack > rideHeight) {
        this.startRide(o);
        return;
      }
      // Rocks still kick you off them, but only if you land on top: running
      // into one on the ground is a crash like any other solid obstacle.
      if (o.kind === 'boulder' && o.bounce) {
        if (heightAboveTrack > 0.5) {
          this.bounceFromCourseFeature(o);
          return;
        }
        this.bumpObject(o);
        continue;
      }
      if (o.kind === 'tree' || o.kind.startsWith('bounce') || (o.bounce && !o.passUnder)) {
        const canBounce = o.kind === 'tree'
          ? heightAboveTrack < 2.65
          : o.bounce ? heightAboveTrack < o.height + 0.1 : heightAboveTrack < 0.75;
        if (canBounce) {
          this.bounceFromCourseFeature(o);
          return;
        }
        continue;
      }

      if (o.kind !== 'pit' && (this.board.active || this.power.rocket > 0)) {
        this.smash(o);
        continue;
      }

      if (o.kind === 'pit') {
        if (heightAboveTrack < 0.6) {
          this.fallOff(o);
          return;
        }
        continue;
      }

      if (o.kind === 'petal') {
        if (heightAboveTrack < 1.05) {
          this.petalBounce();
          return;
        }
        continue;
      }

      if (o.kind === 'meatball') {
        if (o.dropY < 2.2 && heightAboveTrack < 1.25) {
          this.bumpObject(o);
          continue;
        }
        continue;
      }

      // Chocolate balls never hurt: they splat and slide you across the trail.
      if (o.kind === 'chocoBall') {
        if (heightAboveTrack < o.height + 0.2) {
          this.chocolateSlide(o);
          return;
        }
        this.checkCloseCall(o, ds, heightAboveTrack - (o.height + 0.2));
        continue;
      }

      // Spikes never hurt: touching one heals you instead.
      if (o.kind === 'spikes') {
        if (heightAboveTrack < o.height + 0.12) {
          this.spikeHeal(o);
          return;
        }
        this.checkCloseCall(o, ds, heightAboveTrack - (o.height + 0.12));
        continue;
      }

      // Bulldoze: low hazards get flattened instead of ending the run.
      if (this.power.bulldoze > 0 && !o.passUnder && o.height <= 1.9) {
        this.smash(o);
        return;
      }
      // A Sonic Rush roll smashes low hurdles on the way through.
      if (p.slide > 0 && !o.passUnder && o.height <= 1.2) {
        this.smash(o);
        return;
      }

      const bodyTop = heightAboveTrack + (p.slide > 0 ? 0.6 : 1.1);
      // Covered bridges are a passage, not a barrier: you run straight through.
      if (o.kind === 'bridge') continue;
      if (o.kind === 'branch') {
        if (bodyTop > 1.05 && heightAboveTrack < 1.35) {
          this.bumpObject(o);
          continue;
        }
        continue;
      }
      if (o.kind === 'critterSign' || o.kind === 'caneBar') {
        // Slide under the overhead sign or candy-cane gate, or change lane.
        // Running into it on foot bumps it clear, like the other solid hazards.
        if (bodyTop > o.passUnder && heightAboveTrack < o.height) {
          this.bumpObject(o);
        }
        continue;
      }
      if (o.kind === 'block' || o.kind === 'boulder' || o.kind === 'gumball'
        || o.kind === 'gumdrop' || o.kind === 'gummyBear' || o.kind === 'alienGummy' || o.kind === 'chocolateBlock'
        || o.kind === 'lollipopBlock') {
        // Loose candy balls are props: run into one and it rolls out of the way.
        if (o.pushable && heightAboveTrack < o.pushRadius * 2.3 + 0.2) {
          const ballLat = (o.lane === null ? 0 : o.lane * LANE_W) + (o.pushLat || 0);
          const away = Math.abs(ballLat - p.lanePos) < 0.06
            ? (p.lanePos >= 0 ? -1 : 1)
            : Math.sign(ballLat - p.lanePos);
          if (!o.pushCd || o.pushCd <= 0) {
            this.world.shoveObstacle(o, away);
            this.particles.burst(o.mesh.position.x, o.mesh.position.y + o.pushRadius, o.mesh.position.z, 9, {
              colors: [0xffffff, 0xffd36e, 0xff9ecd],
              speed: 2.6,
              size: 0.34,
              life: 0.4,
            });
          }
          continue;
        }
        // Raised candy leaves a gap to duck beneath; low candy is hoppable.
        if (o.passUnder && bodyTop <= o.passUnder) continue;
        const clearanceHeight = o.passOver || Math.max(1.75, o.height - 0.2);
        if (heightAboveTrack < clearanceHeight) {
          this.bumpObject(o);
          continue;
        }
        this.checkCloseCall(o, ds, heightAboveTrack - clearanceHeight);
        continue;
      }
      if (heightAboveTrack < o.height + 0.12) {
        this.bumpObject(o);
        continue;
      }
      this.checkCloseCall(o, ds, heightAboveTrack - (o.height + 0.12));
    }
  }

  /**
   * A bump never ends a run. The Puffle knocks the prop off the deck and it
   * rolls away down the level, so the path stays open and the run goes on.
   */
  bumpObject(o) {
    const p = this.player;
    const lat = (o.lane === null ? 0 : o.lane * LANE_W) + (o.pushLat || 0);
    const away = Math.abs(lat - p.lanePos) < 0.06
      ? (p.lanePos >= 0 ? -1 : 1)
      : Math.sign(lat - p.lanePos);
    const at = this.world.pointAt(o.s, o.lane ?? 0, 0.7);
    o.pushable = true;
    if (!o.pushRadius) o.pushRadius = Math.max(0.55, (o.width || 1) * 0.5);
    o.pushVel = away * 16;
    o.pushCd = 0.5;
    this.particles.burst(at.x, at.y + 0.45, at.z, 14, {
      colors: [0xffffff, 0xffe6a8, this.world.biome.crystal || 0xffb3d4],
      speed: 3.6,
      size: 0.5,
      life: 0.6,
      gravity: -4,
    });
    this.audio.play('crash', { rate: 0.92, gain: 0.58 });
    this.squash = 0.93;
    this.shake = Math.max(this.shake, 0.25);
    p.invuln = Math.max(p.invuln, 0.4);
    if (!(this.bumpToastT > 0)) {
      this.bumpToastT = 3.2;
      this.ui.toast('BUMP · PUSHED CLEAR', 'good');
    }
  }

  /** Coin Storm and Auto Pilot tick while they are active. */
  stepExtraPowers(dt) {
    const p = this.player;
    if (this.power.coinStorm > 0) {
      this.coinStormTick -= dt;
      if (this.coinStormTick <= 0) {
        this.coinStormTick = 0.1;
        const laneLimit = (this.world.laneCount - 1) / 2;
    const lane = Math.floor(Math.random() * this.world.laneCount) - laneLimit;
        this.world.addPickup('coin', p.s + 16 + Math.random() * 10, lane, 0.9);
      }
    }
    if (this.power.autopilot > 0) {
      this.autopilotTick -= dt;
      if (this.autopilotTick <= 0) {
        this.autopilotTick = 0.12;
        this.autoSteer();
      }
    }
  }

  /** Auto Pilot: hop to the nearest lane with a clear run-up. */
  autoSteer() {
    const p = this.player;
    const blocks = (o, lane) => {
      if (o.cleared || o.bounce || o.passUnder || o.passOver) return false;
      if (o.s < p.s + 3.5 || o.s > p.s + 20) return false;
      return Math.abs((o.lane ?? 0) - lane) < 0.6;
    };
    if (!this.world.obstacles.some((o) => blocks(o, p.lane))) return;
    for (const lane of [p.lane - 1, p.lane + 1]) {
      if (lane < -1 || lane > 1) continue;
      if (this.world.obstacles.some((o) => blocks(o, lane))) continue;
      this.changeLane(Math.sign(lane - p.lane));
      return;
    }
  }

  /** Hop onto a rolling gumball: it carries the run forward while you stand on it. */
  startRide(o) {
    const p = this.player;
    this.ride = { ball: o, t: 0, stars: 0, starT: 0 };
    o.pushVel = 0;
    o.roll = 0;
    p.vy = 0;
    p.grounded = false;
    p.jumps = 0;
    p.slide = 0;
    p.y = this.world.groundHeight(p.s) + o.height - 0.1;
    this.ui.toast(
      o.kind === 'chocoBar' ? 'CHOCOLATE BAR RIDE · JUMP TO HOP OFF'
        : o.kind === 'candyTaxi' ? 'TAXI RIDE · STARS RAIN DOWN · JUMP TO HOP OFF'
        : 'GUMBALL RIDE · JUMP TO HOP OFF',
      'good'
    );
    this.audio.play('jump', { rate: 1.45, gain: 0.7 });
    this.particles.burst(p.x, p.y + 0.2, p.z, 16, {
      colors: [0xffffff, 0xffd36e, 0xff9ecd],
      speed: 3,
      size: 0.7,
      life: 0.6,
      gravity: -2,
    });
  }

  stepRide(dt) {
    const ride = this.ride;
    if (!ride) return;
    const p = this.player;
    const ball = ride.ball;
    if (ball.cleared && !ball.rolling) {
      this.endRide(false);
      return;
    }
    ride.t += dt;
    const ground = this.world.groundHeight(p.s, p.lanePos);
    // the ball rolls forward underfoot, so the run speeds up while riding
    const taxi = ball.kind === 'candyTaxi';
    p.s += BASE_SPEED * (taxi ? 0.62 : 0.35) * dt;
    this.distance = p.s - RUN_START_S + this.rideCredit;
    p.y = ground + ball.height - 0.12;
    p.vy = 0;
    p.grounded = false;
    p.jumps = 0;
    p.invuln = Math.max(p.invuln, 0.12);
    ball.s = p.s;
    ball.pushLat = p.lanePos;
    ball.roll += dt * 10;
    ball.mesh.position.x = p.x;
    ball.mesh.position.z = p.z;
    // Bars slide flat underfoot; only the round candy actually rolls.
    if (ball.kind !== 'chocoBar' && !taxi) ball.mesh.rotation.x = ball.roll;
    // A taxi ride rains star coins down the avenue ahead of you.
    if (taxi) {
      ride.starT -= dt;
      if (ride.starT <= 0) {
        ride.starT = 0.9;
        const laneLimit = (this.world.laneCount - 1) / 2;
        const lane = Math.max(-laneLimit, Math.min(laneLimit, Math.round(p.lanePos / LANE_W)));
        for (let k = 0; k < 4; k++) {
          this.world.addPickup('coin', p.s + 7 + k * 2.2, lane, 1.4 + Math.sin(k * 0.8) * 0.5);
        }
      }
    }
    if (ride.t > 7 || Math.abs(ball.pushLat) > TRACK_HALF + 1.4) this.endRide(true);
  }

  endRide(launch) {
    if (!this.ride) return;
    const ride = this.ride;
    const ball = ride.ball;
    this.ride = null;
    const p = this.player;
    if (launch) {
      p.vy = Math.max(p.vy, JUMP_V * 0.95);
      p.grounded = false;
      p.jumps = 1;
      ball.cleared = true;
      ball.rolling = true;
      ball.pushVel = (p.lanePos >= 0 ? -1 : 1) * (ball.kind === 'chocoBar' || ball.kind === 'candyTaxi' ? 14 : 10);
      // A taxi ride pays a fare: a base fare, a bonus for time, and every star
      // collected on the way.
      if (ball.kind === 'candyTaxi') {
        const fare = 40 + Math.floor(ride.t * 15) + (ride.stars || 0) * 2;
        this.coins += fare;
        this.pickupPoints += fare * this.mult;
        this.ui.toast(`TAXI FARE · +${fare} STARS`, 'good');
        this.ui.refreshWallet?.(this.save.d);
        this.audio.play('coin', { rate: 1.2, gain: 1 });
      }
      this.squash = 1.1;
    }
    p.speed = BASE_SPEED;
  }

  bounceFromCourseFeature(o) {
    const p = this.player;
    this.faceSplat(this.splatMaterialFor(o));
    o.cleared = true;
    // Bounce pads stay on the track and spring back. Candy rolls away. Only
    // broken props pop out of sight.
    const isPad = o.kind.startsWith('bounce');
    if (o.rideable) o.rolling = true;
    else if (isPad) o.bounceAnim = 0.5;
    else o.mesh.visible = false;
    // Every bounce is a clear, readable arc: same lift on every pad, so the
    // next landing and the coins above it are easy to learn and predict.
    const bounceVelocity = {
      bounceIce: 12.4,
      bounceCrystal: 12.2,
      bounceCloud: 11.8,
      bounceMushroom: 12,
      bounceSand: 11.8,
      bounceVent: 12.8,
      bounceRune: 12.2,
      bouncePortal: 12.4,
      bounceWater: 12,
      bounceGumdrop: 12.2,
      bounceRainbowPad: 12.8,
      bounceGumball: 12.4,
      bounceLollipop: 12,
      bounceAlienGummy: 12.8,
      gummyBear: 12.4,
      gumball: 12,
      boulder: 11.8,
      tree: 12,
    }[o.kind] || 12;
    this.audio.play('bounce', { rate: isPad ? 1.08 : 0.92, gain: isPad ? 0.9 : 0.72 });
    p.vy = Math.max(p.vy, bounceVelocity);
    if (this.power.spring > 0) p.vy *= 1.15;
    // A held jump on a pad adds a little extra lift.
    if (this.jumpHeld) p.vy *= 1.07;
    p.grounded = false;
    p.jumps = 0;
    // A bouncy pad is not a hit: the Puffle keeps its full look on the way up.
    p.hitFlash = 0;
    if (o.kind === 'gumball') {
      // send the ball rolling away from the hit
      o.pushVel = (p.lanePos >= 0 ? -1 : 1) * 10;
      o.pushCd = 0.35;
    }
    if (o.kind === 'tree') {
      const direction = o.lane === 0
        ? (Math.random() < 0.5 ? -1 : 1)
        : -Math.sign(o.lane);
      p.lane = THREE.MathUtils.clamp((o.lane ?? 0) + direction, -(this.world.laneCount - 1) / 2, (this.world.laneCount - 1) / 2);
    } else if (o.kind === 'gummyBear') {
      // Bounce off the bear and get thrown into a different lane, so the hit
      // redirects the run instead of just stopping it.
      const bearLane = o.lane ?? 0;
      const away = bearLane === 0
        ? (p.lanePos >= 0 ? -1 : 1)
        : -Math.sign(bearLane);
      this.follow.active = false;
      p.lane = THREE.MathUtils.clamp(bearLane + away, -(this.world.laneCount - 1) / 2, (this.world.laneCount - 1) / 2);
      p.lanePos = p.lane * LANE_W;
      this.shake = 0.28;
    }
    this.squash = 1.22;
    this.shake = Math.max(this.shake, isPad ? 0.24 : 0.16);
    this.addCombo();
    const biomeColor = this.world.biome.crystal;
    const colors = o.kind === 'bounceIce'
      ? [0xa8efff, 0xffffff, 0x8fd8ff]
      : o.kind === 'bounceWater'
        ? [0x5fd8e8, 0xffffff, 0x8ff0ff]
        : o.kind === 'bounceVent'
          ? [0xff6538, 0xffd36e, 0xffffff]
          : [biomeColor, 0xffffff, 0xffd36e];
    this.particles.burst(p.x, p.y + 0.35, p.z, 26, {
      colors,
      speed: 4.4,
      size: 0.82,
      life: 0.7,
      gravity: -2.5,
    });
    this.audio.play('jump', { rate: o.kind === 'bounceIce' ? 1.35 : 1.05, gain: 0.9 });
    const bounceText = {
      bounceIce: 'ICE SPRING!',
      bounceWater: 'SPLASH BOUNCE!',
              bounceGumdrop: 'GUMDROP BOUNCE!',
        bounceRainbowPad: 'RAINBOW BOUNCE!',
      bounceGumball: 'GUMBALL BOOST!',
      bounceLollipop: 'LOLLIPOP SPRING!',
      bounceAlienGummy: 'ALIEN GUMMY BOOST!',
      gummyBear: 'GUMMY BEAR BOUNCE!',
      gumball: 'GUMBALL BOUNCE!',
      boulder: 'ROCK BOUNCE!',
      bounceCrystal: 'CRYSTAL REBOUND!',
      bounceCloud: 'CLOUD BOUNCE!',
      bounceMushroom: 'MUSHROOM BOUNCE!',
      bounceSand: 'DUNE HOP!',
      bounceVent: 'VOLCANO BOOST!',
      bounceRune: 'RUNE LAUNCH!',
      bouncePortal: 'RIFT LAUNCH!',
      tree: 'TREE BOUNCE!',
    };
    this.ui.toast(
      bounceText[o.kind] || 'BOUNCE!',
      'good'
    );
  }

  /* Close Call: clearing a hazard with barely any height to spare pays a bonus */
  checkCloseCall(o, ds, clearance) {
    if (o.nearMissed || o.kind === 'pit' || o.kind === 'branch' || o.kind === 'bridge') return;
    if (ds > 0.05 || ds < -0.5) return;
    if (clearance < 0 || clearance > 0.45) return;
    o.nearMissed = true;
    this.closeCalls = (this.closeCalls || 0) + 1;
    this.pickupPoints += 40 * this.mult;
    this.addCombo();
    this.shake = Math.max(this.shake, 0.2);
    this.audio.play('coin', { rate: 1.6, gain: 0.6 });
    this.ui.toast(`CLOSE CALL · +${40 * this.mult}`, 'good');
    const at = this.world.pointAt(o.s, o.lane ?? 0, 0.8);
    this.particles.burst(at.x, at.y, at.z, 12, {
      colors: [0xffffff, 0xffd34a],
      speed: 3.2,
      size: 0.6,
      life: 0.5,
      gravity: -2,
    });
  }

  smash(o) {
    this.faceSplat(this.splatMaterialFor(o));
    o.cleared = true;
    o.mesh.visible = false;
    const at = this.world.pointAt(o.s, o.lane ?? 0, 0.8);
    this.particles.burst(at.x, at.y, at.z, 18, {
      colors: [0xffd34a, 0xffffff, 0xff9ecf],
      speed: 4.6,
      size: 0.85,
      life: 0.65,
      gravity: -3,
    });
    this.audio.play('coin', { rate: 0.8, gain: 0.8 });
    this.pickupPoints += 25;
    this.shake = Math.max(this.shake, 0.25);
  }

  /** Straight into the melt: liquid never ends a run, it floats you back. */
  fallOff() {
    if (this.state !== 'playing') return;
    if (!this.lavaRescue) {
      this.startLavaRescue();
      return;
    }
    const p = this.player;
    const melt = this.world.meltName || 'HOT CHOCOLATE';
    const pink = melt === 'HOT COTTON CANDY';
    this.particles.burst(p.x, p.y + 0.3, p.z, 34, {
      colors: pink ? [0xff8ec9, 0xffe2f2, 0xffffff] : [0x5a2c1a, 0xd8933c, 0xffe2a1],
      speed: 5.5,
      size: 1.0,
      life: 0.9,
      gravity: -3,
    });
    this.ui.flashDamage();
    this.ui.toast(`SPLASH · ${melt}`, 'bad');
    this.shake = Math.max(this.shake, 0.6);
    this.audio.play('jump', { rate: 0.4, gain: 0.9 });
    this.die('hotchocolate');
  }

  /* ── treehouse slide: loop, slide and portal out ───────────── */

  /** Run into a forest treehouse doorway and the slide takes over. */
  stepTreeSlide(dt) {
    if (this.treeRide) {
      this.stepTreeRide(dt);
      return;
    }
    if (this.state !== 'playing' || this.lavaRescue || this.zipRide.active || this.ride) return;
    const p = this.player;
    for (const feature of this.world.treeSlides || []) {
      if (feature.used) continue;
      // A shout as you come up on it, so the doorway is not easy to miss.
      const ahead = feature.s - p.s;
      if (!feature.hinted && ahead > 0 && ahead < 32) {
        feature.hinted = true;
        this.ui.toast('TREEHOUSE SLIDE AHEAD · RUN IN', 'good');
      }
      if (p.s < feature.s - 1.4 || p.s > feature.s + 1.6) continue;
      this.startTreeSlide(feature);
      return;
    }
  }

  startTreeSlide(feature) {
    const p = this.player;
    feature.used = true;
    this.treeRide = { t: 0, fromS: p.s, feature };
    this.follow.active = false;
    p.invuln = Math.max(p.invuln || 0, 14);
    p.vy = 0;
    p.grounded = false;
    this.buildSlideTube();
    if (this.pastelSkyArt) this.pastelSkyArt.visible = false;
    this.ui.toast('TREEHOUSE · LOOP SLIDE', 'good');
    this.audio.play('jump', { rate: 1.2, gain: 0.9 });
    this.particles.burst(p.x, p.y + 0.6, p.z, 26, {
      colors: [0xffb3e8, 0xffd34a, 0x8ff0ff],
      speed: 4.4,
      size: 0.8,
      life: 0.8,
      gravity: -1.6,
    });
  }

  /** Two loops of the slide, then out of the chute and into a portal. */
  stepTreeRide(dt) {
    const ride = this.treeRide;
    const p = this.player;
    const DURATION = 3.6;
    const DISTANCE = 92;
    const TURNS = 2;
    ride.t += dt;
    const u = Math.min(1, ride.t / DURATION);
    p.s = ride.fromS + u * DISTANCE;
    p.speed = DISTANCE / DURATION;
    p.invuln = Math.max(p.invuln, 0.6);
    p.vy = 0;
    p.grounded = false;
    p.slide = 0;
    p.jumps = 0;
    const angle = u * Math.PI * 2 * TURNS;
    p.lanePos = Math.cos(angle) * 2.2;
    p.lane = Math.max(-(this.world.laneCount - 1) / 2, Math.min((this.world.laneCount - 1) / 2, Math.round(p.lanePos / LANE_W)));
    p.y = this.world.groundHeight(p.s) + 3.2 + Math.sin(angle) * 2.4;
    this.lean = Math.sin(angle) * 0.4;
    this.squash = 1 + Math.sin(angle) * 0.06;
    // The slide pulls the lens a little wider and adds a light rumble.
    const treeFov = (this.camBaseFov || this.camera.fov) + 12;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, treeFov, 5, dt);
    this.camera.updateProjectionMatrix();
    this.shake = Math.max(this.shake, 0.035 + 0.02 * Math.abs(Math.sin(angle * 2)));
    // Only a short run of the tube is drawn, a little ahead of the rider. The
    // window moves every frame, so the tube slides smoothly instead of jumping,
    // and the last of it fades out so the tube never pops off at the chute.
    const look = this.slideTubeLook(ride.t);
    this.setSlideTubeWindow(look.u0, look.u1, look.fade);
    if (Math.random() < 0.6) {
      this.particles.burst(p.x, p.y + 0.4, p.z, 4, {
        colors: [0xffb3e8, 0xffffff, 0xffd34a],
        speed: 2.4,
        size: 0.5,
        life: 0.5,
        gravity: -1.4,
      });
    }
    if (u >= 1) this.endTreeSlide();
  }

  endTreeSlide() {
    const p = this.player;
    const ride = this.treeRide;
    this.treeRide = null;
    if (this.slideTube) this.slideTube.visible = false;
    if (this.slideGlow) this.slideGlow.visible = false;
    p.lane = 0;
    p.lanePos = 0;
    p.y = this.world.groundHeight(p.s);
    p.vy = 0;
    p.grounded = true;
    p.jumps = 0;
    p.slide = 0;
    p.speed = Math.max(p.speed * 0.5, BASE_SPEED);
    p.invuln = Math.max(p.invuln || 0, 3);
    this.world.clearAhead(p.s - 2, 26);
    // The slide lands you at a portal that leads on to the next level.
    this.world.addGate(p.s + 9);
    this.syncPlayer();
    this.snapCamera();
    this.particles.burst(p.x, p.y + 0.5, p.z, 30, {
      colors: [0xffb3e8, 0xffd34a, 0x8ff0ff, 0xffffff],
      speed: 4.6,
      size: 0.9,
      life: 0.9,
      gravity: -2,
    });
    this.ui.toast('SLIDE OUT · PORTAL AHEAD', 'good');
    this.audio.play('coin', { rate: 0.9, gain: 0.9 });
    if (ride) this.pickupPoints += 120;
  }

  /** Warm the slide tube once, so a ride never waits on its first frame. */
  primeSlideTube() {
    if (this.slideTube || this.treeRide) return;
    this.treeRide = { t: 0, fromS: this.player.s, feature: null };
    this.buildSlideTube();
    this.treeRide = null;
    // Nothing is drawn until a real ride opens the window.
    this.setSlideTubeWindow(0, 0);
  }

  /** A candy slide tube along the whole ride, so its window can slide. */
  buildSlideTube() {
    const ride = this.treeRide;
    if (!ride) return;
    if (!this.slideTube) {
      const material = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xffffff,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: SLIDE_TUBE_OPACITY,
        roughness: 0.35,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.slideTube = new THREE.Mesh(new THREE.BufferGeometry(), material);
      this.slideTube.frustumCulled = false;
      this.scene.add(this.slideTube);
      // A wider, additive shell in the same colours, so the skin glows.
      this.slideGlow = new THREE.Mesh(
        new THREE.BufferGeometry(),
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: SLIDE_GLOW_OPACITY,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      this.slideGlow.frustumCulled = false;
      this.scene.add(this.slideGlow);
    }
    // The tube wears the level's own skin: the shell colour for the base and
    // the door colour for the bright bands, so it matches the treehouse.
    const rideSkin = this.world.treehouseSkin ? this.world.treehouseSkin() : null;
    const doorC = new THREE.Color(rideSkin ? rideSkin.doorHex || rideSkin.door.color : 0xff3f9a);
    const shellC = new THREE.Color(rideSkin ? rideSkin.shell : 0xff9ed8);
    const glowC = new THREE.Color(rideSkin ? rideSkin.shellGlow : 0xff5fb4);
    const stripeTex = slideStripeTexture(shellC.getHex(), doorC.getHex(), 14, true);
    if (this.slideTube.material.map !== stripeTex) {
      this.slideTube.material.map = stripeTex;
      this.slideTube.material.emissiveMap = stripeTex;
      this.slideTube.material.needsUpdate = true;
    }
    this.slideGlow.material.color.copy(glowC);
    // The whole path is built once per ride, and one build is enough for the
    // whole slide. A short window of rings is drawn each frame, so the tube
    // frames the track instead of covering it, and it never jumps in steps.
    const DISTANCE = 92;
    const SAMPLES = 120;
    const RINGS = 240;
    const points = [];
    for (let i = 0; i <= SAMPLES; i++) {
      const u = i / SAMPLES;
      const s = ride.fromS + u * DISTANCE;
      const angle = u * Math.PI * 4;
      points.push(this.world.pointAt(
        s,
        (Math.cos(angle) * 2.2) / LANE_W,
        this.world.groundHeight(s) + 3.2 + Math.sin(angle) * 2.4
      ));
    }
    const curve = new THREE.CatmullRomCurve3(points);
    this.slideTube.geometry.dispose();
    this.slideTube.geometry = new THREE.TubeGeometry(curve, RINGS, 1.35, 8, false);
    this.slideTube.visible = true;
    this.slideGlow.geometry.dispose();
    this.slideGlow.geometry = new THREE.TubeGeometry(curve, RINGS, 1.85, 6, false);
    this.slideGlow.visible = true;
    const look = this.slideTubeLook(ride.t);
    this.setSlideTubeWindow(look.u0, look.u1, look.fade);
  }

  /** Where the tube window sits, and how clear it is, at a ride time. */
  slideTubeLook(t) {
    const DURATION = 3.6;
    const u0 = (t + SLIDE_TUBE_LEAD) / DURATION;
    const u1 = (t + SLIDE_TUBE_LEAD + SLIDE_TUBE_WINDOW) / DURATION;
    const fade = Math.min(1, Math.max(0, ((1 - u0) * DURATION) / SLIDE_TUBE_FADE));
    return { u0, u1, fade };
  }

  /**
   * Draw only the rings between two points of the ride (u = 0 at the top of
   * the slide, u = 1 at the chute). Rings are stored in order along the tube,
   * so a window of rings is one contiguous draw range. The ride also fades the
   * tube out near the chute, where there is no more slide to draw.
   */
  setSlideTubeWindow(u0, u1, fade = 1) {
    const end = Math.min(1, u1);
    const span = Math.max(0.02, end - Math.min(1, u0));
    const start = Math.max(0, end - span);
    const draw = (mesh, base) => {
      if (!mesh || !mesh.geometry || !mesh.geometry.parameters) return;
      const geo = mesh.geometry;
      const rings = geo.parameters.tubularSegments;
      const perRing = geo.parameters.radialSegments * 6;
      const from = Math.max(0, Math.min(rings, Math.floor(start * rings)));
      const to = Math.max(from, Math.min(rings, Math.ceil(end * rings)));
      geo.setDrawRange(from * perRing, (to - from) * perRing);
      mesh.material.opacity = base * fade;
    };
    draw(this.slideTube, SLIDE_TUBE_OPACITY);
    draw(this.slideGlow, SLIDE_GLOW_OPACITY);
  }

  /**
   * Molten lava in the forest: you sink, melt, and a dirt flower lifts you out.
   */
  startLavaRescue() {
    const p = this.player;
    this.lavaRescue = { t: 0, fromS: p.s };
    this.follow.active = false;
    p.invuln = Math.max(p.invuln || 0, 8);
    p.vy = 0;
    p.speed = Math.max(0, p.speed * 0.5);
    this.buildDirtFlower();
    this.ui.flashDamage();
    const lava = this.world.biome.id === 'caneforest';
    const melt = this.world.meltName || 'HOT CHOCOLATE';
    // Any liquid floats you back onto a fresh path. Nothing here ends a run.
    this.ui.toast(lava ? 'MOLTEN LAVA · MELTING' : `SPLASH · ${melt} · SWIM BACK`, 'good');
    this.shake = Math.max(this.shake, 0.55);
    this.audio.play('jump', { rate: 0.4, gain: 0.9 });
    const pink = melt === 'HOT COTTON CANDY';
    this.particles.burst(p.x, p.y + 0.3, p.z, 30, {
      colors: lava
        ? [0xff7a2a, 0xffb347, 0xffe2a1, 0x7a2a12]
        : pink ? [0xff8ec9, 0xffe2f2, 0xffffff] : [0x5a2c1a, 0xd8933c, 0xffe2a1],
      speed: 5,
      size: 0.95,
      life: 0.9,
      gravity: -3,
    });
  }

  /** The dirt flower that saves you: soil petals, green stalk, glowing core. */
  buildDirtFlower() {
    if (this.dirtFlower) return;
    const group = new THREE.Group();
    const soil = new THREE.MeshStandardMaterial({ color: 0x8a5636, roughness: 0.95 });
    const soilDark = new THREE.MeshStandardMaterial({ color: 0x5f3921, roughness: 0.98 });
    const stalk = new THREE.MeshStandardMaterial({ color: 0x63d06a, roughness: 0.55, emissive: 0x1b3d12, emissiveIntensity: 0.5 });
    const core = new THREE.MeshStandardMaterial({ color: 0xfff3a8, emissive: 0xffc93a, emissiveIntensity: 1.2, roughness: 0.4 });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 3.1, 8), stalk);
    stem.position.y = 0.6;
    stem.name = 'dirtflower';
    group.add(stem);
    for (const [ring, count, radius, material] of [[0, 7, 1.5, soil], [1, 5, 1.0, soilDark]]) {
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + ring * 0.45;
        const petal = new THREE.Mesh(new THREE.SphereGeometry(0.62, 8, 6), material);
        petal.scale.set(1, 0.4, 1.5);
        petal.position.set(Math.cos(angle) * radius, 2.05 + ring * 0.3, Math.sin(angle) * radius);
        petal.rotation.y = -angle;
        petal.name = 'dirtflower';
        group.add(petal);
      }
    }
    const heart = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), core);
    heart.position.y = 2.55;
    heart.name = 'dirtflower';
    group.add(heart);
    for (const side of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.5, 7, 5), stalk);
      leaf.scale.set(1.6, 0.22, 0.7);
      leaf.position.set(side * 0.85, 1.15, 0);
      leaf.rotation.z = side * 0.45;
      leaf.name = 'dirtflower';
      group.add(leaf);
    }
    group.visible = false;
    this.scene.add(group);
    this.dirtFlower = group;
  }

  /** Sink, get lifted, get dragged onto a fresh path. */
  stepLavaRescue(dt) {
    const rescue = this.lavaRescue;
    if (!rescue) return;
    const p = this.player;
    rescue.t += dt;
    const t = rescue.t;
    if (t < 0.7) {
      p.s = rescue.fromS;
      p.y = this.world.groundHeight(p.s) - Math.min(1.3, t * 2.0);
    } else if (t < 2.1) {
      p.s = rescue.fromS;
      const u = (t - 0.7) / 1.4;
      const ground = this.world.groundHeight(p.s);
      p.y = ground - 1.3 + u * 3.7;
      if (this.dirtFlower) {
        this.dirtFlower.visible = true;
        this.dirtFlower.position.set(p.x, p.y - 2.3, p.z);
        this.dirtFlower.scale.setScalar(0.45 + u * 0.55);
      }
      if (Math.random() < 0.55) {
        this.particles.burst(p.x, p.y + 0.2, p.z, 5, {
          colors: [0x8a5636, 0x63d06a, 0xfff3a8],
          speed: 2.4,
          size: 0.5,
          life: 0.5,
          gravity: -2,
        });
      }
    } else if (t < 2.9) {
      const u = (t - 2.1) / 0.8;
      p.s = rescue.fromS + u * 26;
      const ground = this.world.groundHeight(p.s);
      p.y = ground + 2.4 - u * 2.0;
      if (this.dirtFlower) this.dirtFlower.position.set(p.x, p.y - 2.3, p.z - 1.2);
    } else {
      this.endLavaRescue();
    }
  }

  /** Back on a new path: a mountain over the trail and a zip line over spikes. */
  endLavaRescue() {
    const p = this.player;
    this.lavaRescue = null;
    if (this.dirtFlower) this.dirtFlower.visible = false;
    p.lane = 0;
    p.lanePos = 0;
    p.y = this.world.groundHeight(p.s);
    p.vy = 0;
    p.grounded = true;
    p.jumps = 0;
    p.slide = 0;
    p.speed = Math.max(p.speed, 8);
    p.invuln = Math.max(p.invuln || 0, 3.5);
    this.world.clearAhead(p.s - 1, 34);
    // The flower lays a new path that climbs a mountain: the crest is ahead of
    // you, and the zip line over the spikes waits on the far side.
    const hill = this.world.planMountainRoute(p.s + 3);
    this.mountainZipAt = hill.s1 + 6;
    this.syncPlayer();
    this.snapCamera();
    this.particles.burst(p.x, p.y + 0.4, p.z, 26, {
      colors: [0x8a5636, 0x63d06a, 0xfff3a8, 0xffd34a],
      speed: 4,
      size: 0.8,
      life: 0.8,
      gravity: -2.5,
    });
    this.ui.toast('DIRT FLOWER RESCUE · NEW PATH OVER THE MOUNTAIN', 'good');
    this.audio.play('coin', { rate: 0.9, gain: 0.9 });
  }

  /** Past the far side of the mountain: spikes ahead and the zip line starts. */
  tickMountainZip() {
    if (!this.mountainZipAt) return;
    if (this.state !== 'playing') return;
    if (this.player.s < this.mountainZipAt) return;
    this.mountainZipAt = null;
    this.world.addSpikeField(this.player.s + 10, 110);
    this.startZipRide();
    this.ui.toast('ZIP LINE · OVER THE SPIKES', 'good');
  }

  /** Is this lane free of anything that hurts over the next stretch? */
  laneClear(lane, s, dist) {
    for (const o of this.world.obstacles) {
      if (o.cleared) continue;
      if (o.s < s - 2 || o.s > s + dist) continue;
      if (o.lane !== null && o.lane !== lane) continue;
      if (o.kind === 'pit' || o.kind === 'spikes' || o.kind === 'chocoBall'
        || o.kind === 'bridge' || o.passUnder) continue;
      return false;
    }
    return true;
  }

  /** The clearest lane in the next stretch of trail, or null if all are bad. */
  safeLaneAhead(s, dist) {
    for (const lane of Array.from({ length: this.world.laneCount }, (_, index) => index - (this.world.laneCount - 1) / 2)) {
      if (this.laneClear(lane, s, dist)) return lane;
    }
    return null;
  }

  /** Chocolate splat: no damage, droplets, and a slide toward the clear lane. */
  chocolateSlide(o) {
    const p = this.player;
    if (o.splatCd > 0) return;
    o.splatCd = 1.4;
    const safe = this.safeLaneAhead(p.s, 36);
    const ballLane = o.lane ?? 0;
    // Slide clear of the ball, aiming at a lane with a clean run ahead.
    const options = Array.from({ length: this.world.laneCount }, (_, index) => index - (this.world.laneCount - 1) / 2).filter((lane) => lane !== ballLane);
    const clear = options.find((lane) => this.laneClear(lane, p.s, 36));
    const target = safe !== null && safe !== ballLane
      ? safe
      : clear !== undefined
        ? clear
        : ballLane === 0
          ? (p.lanePos >= 0 ? 1 : -1)
          : 0;
    p.lane = THREE.MathUtils.clamp(target, -(this.world.laneCount - 1) / 2, (this.world.laneCount - 1) / 2);
    this.follow.active = false;
    this.chocoSlideT = 1.1;
    p.invuln = Math.max(p.invuln || 0, 0.45);
    this.squash = 0.86;
    this.shake = Math.max(this.shake, 0.22);
    const at = this.world.pointAt(o.s, ballLane, 1.1);
    this.particles.burst(at.x, at.y, at.z, 26, {
      colors: [0x4a2413, 0x7b4423, 0xb9793f, 0xffe3c2],
      speed: 4.8,
      size: 0.85,
      life: 0.85,
      gravity: -3.2,
    });
    this.particles.burst(p.x, p.y + 0.55, p.z, 14, {
      colors: [0x5a2c1a, 0x8a5636, 0xffe3c2],
      speed: 3.2,
      size: 0.6,
      life: 0.65,
      gravity: -2.6,
    });
    const away = Math.sign((p.lanePos || 0.01) - ballLane * LANE_W) || 1;
    this.world.shoveObstacle(o, away);
    this.ui.toast('CHOCOLATE SPLAT · SLIDE', 'good');
    this.audio.play('coin', { rate: 0.6, gain: 0.85 });
  }

  /**
   * Mint spikes are superpowers, never walls: no damage, a speed rush, jumps
   * refilled, a shield, and a random power so you get further down the trail.
   */
  spikeHeal(o) {
    const p = this.player;
    p.jumps = 0;
    p.invuln = Math.max(p.invuln || 0, 2.4);
    // A spike always gives a short rush, but it caps out, so a whole bed of
    // spikes cannot build one endless sprint.
    this.mintRushT = Math.min(MINT_RUSH_MAX, this.mintRushT + MINT_RUSH_GAIN);
    const full = o.healed;
    o.healed = true;
    this.ui.setPowers(this.power);
    if (full) return;
    this.power.shield = Math.max(this.power.shield, 8);
    this.squash = 1.12;
    this.pickupPoints += 60;
    // Power gifts are rationed: one every MINT_GIFT_GAP metres, so a spike
    // field hands out two or three at most instead of a fresh power each spike.
    const canGift = this.mintGiftCd <= 0 && p.s - this.mintGiftS >= MINT_GIFT_GAP;
    let gift = null;
    if (canGift) {
      const gifts = [
        'boost', 'dash', 'glide', 'sonic', 'magnet', 'spring', 'rocket',
        'invisible', 'bulldoze', 'pogo', 'coinStorm', 'infiniteJump', 'warp',
      ];
      gift = gifts[Math.floor(Math.random() * gifts.length)];
      this.power[gift] = Math.max(this.power[gift] || 0, POWERUPS[gift].duration || 6);
      this.mintGiftCd = MINT_GIFT_COOLDOWN;
      this.mintGiftS = p.s;
      this.ui.setPowers(this.power);
    }
    this.ui.toast(
      gift ? `MINT SUPERPOWER \u00b7 ${POWERUPS[gift].name.toUpperCase()}` : 'MINT SPIKE \u00b7 RUSH + SHIELD',
      'good'
    );
    this.audio.play('coin', { rate: gift ? 1.5 : 1.25, gain: 0.8 });
    this.particles.burst(p.x, p.y + 0.5, p.z, gift ? 20 : 12, {
      colors: [0x8ff0a8, 0xffffff, 0x8ff0ff],
      speed: 3.6,
      size: 0.7,
      life: 0.7,
      gravity: -1.5,
    });
  }

  /**
   * A split trail never drops you: the decks hold, and the little rotator in
   * the seam catches you and lifts you back onto the deck you came from.
   */
  stepSplitAssist(piece, dt) {
    const p = this.player;
    if (this.state !== 'playing') return;
    const gap = piece.split.gap;
    const limit = TRACK_HALF - 0.15;
    // Nothing on the middle of a split lets you off the deck sideways.
    if (p.lanePos > limit) p.lanePos = limit;
    else if (p.lanePos < -limit) p.lanePos = -limit;
    if (Math.abs(p.lanePos) > gap + 0.4) return;
    const side = p.lanePos >= 0 ? 1 : -1;
    p.lanePos = THREE.MathUtils.damp(p.lanePos, side * (gap + 0.85), 7, dt);
    p.lane = side;
    if (piece.lifted) return;
    piece.lifted = true;
    const deck = this.world.groundHeight(p.s, p.lanePos);
    p.y = Math.max(p.y, deck + 0.7);
    p.vy = Math.max(p.vy, 3.2);
    p.grounded = false;
    p.jumps = 0;
    p.invuln = Math.max(p.invuln, 1.4);
    this.squash = 1.12;
    this.particles.burst(p.x, p.y + 0.3, p.z, 16, {
      colors: [0x8ff0ff, 0xffffff, 0xffd36e],
      speed: 3.2,
      size: 0.7,
      life: 0.6,
      gravity: -2,
    });
    this.ui.toast('ROTATOR LIFT · BACK ON THE DECK', 'good');
    this.audio.play('jump', { rate: 1.25, gain: 0.85 });
  }

  /** A bouncy pad can throw you onto a coaster or into flight for a stretch. */
  startPadRide() {
    if (this.state !== 'playing' || this.padRide) return false;
    const p = this.player;
    const kind = Math.random() < 0.5 ? 'coaster' : 'flight';
    const len = kind === 'coaster' ? 46 + Math.random() * 20 : 34 + Math.random() * 16;
    this.padRide = {
      kind,
      t: 0,
      fromS: p.s,
      until: p.s + len,
      trailT: 0,
      base: this.world.rideSurface(p.s),
    };
    this.world.clearAhead(p.s - 2, len + 8);
    this.ui.toast(kind === 'coaster' ? 'COASTER RIDE!' : 'MINT FLIGHT!', 'good');
    this.audio.play('jump', { rate: kind === 'coaster' ? 1.15 : 1.6, gain: 0.9 });
    this.particles.burst(p.x, p.y + 0.4, p.z, 24, {
      colors: kind === 'coaster' ? [0x8ff0ff, 0xffffff, 0xffd36e] : [0x8ff0a8, 0xffffff, 0xbfa8ff],
      speed: 4.4,
      size: 0.85,
      life: 0.8,
      gravity: -1.8,
    });
    this.squash = 1.16;
    this.shake = Math.max(this.shake, 0.25);
    return true;
  }

  /** While the pad ride lasts the Puffle rides the air, above every hazard. */
  stepPadRide(dt) {
    const ride = this.padRide;
    if (!ride) return;
    const p = this.player;
    ride.t += dt;
    // Ride over the highest point of the trail, not the surface underfoot: the
    // seam of a split or a dropped cliff would otherwise pull the rider down.
    const surface = this.world.rideSurface(p.s);
    if (!Number.isFinite(ride.base)) ride.base = surface;
    ride.base = Math.max(surface, ride.base - 3.2 * dt);
    const hover = ride.kind === 'coaster'
      ? 1.3 + Math.sin(ride.t * 6) * 0.16
      : 2.55 + Math.sin(ride.t * 2.6) * 0.3;
    p.y = ride.base + hover;
    p.vy = 0;
    p.grounded = false;
    p.jumps = 0;
    p.invuln = Math.max(p.invuln, 0.2);
    p.slide = 0;
    this.world.clearAhead(p.s - 1, 12);
    ride.trailT -= dt;
    if (ride.trailT <= 0) {
      ride.trailT = 0.06;
      this.particles.burst(p.x, p.y + 0.1, p.z, 3, {
        colors: ride.kind === 'coaster'
          ? [0x8ff0ff, 0xffffff, 0xffd36e]
          : [0x8ff0a8, 0xffffff, 0xbfa8ff],
        speed: 2.2,
        size: 0.55,
        life: 0.5,
        gravity: -0.5,
      });
    }
    if (p.s >= ride.until || ride.t > 16) this.endPadRide();
  }

  /** Off the ride: drop back onto the trail and keep running. */
  endPadRide() {
    if (!this.padRide) return;
    const kind = this.padRide.kind;
    this.padRide = null;
    const p = this.player;
    p.grounded = false;
    p.vy = kind === 'coaster' ? 2.4 : 0.4;
    p.jumps = 0;
    this.squash = 0.88;
    this.ui.toast(kind === 'coaster' ? 'COASTER DROP!' : 'FLIGHT DROP!', 'good');
  }

  /**
   * Off the edge of the course: the nearest chocolate petal pad on the map
   * bounces the Puffle straight back up instead of letting the run end.
   */
  startPetalFall() {
    if (this.state !== 'playing') return;
    // A split trail's net is walkable, so never rewind the map from one.
    if (this.world.pieceAt(this.player.s)?.split) {
      const p = this.player;
      p.lanePos = p.lanePos >= 0 ? LANE_W : -LANE_W;
      p.lane = Math.sign(p.lanePos);
      p.y = this.world.groundHeight(p.s, p.lanePos) + 0.1;
      p.vy = 0;
      p.grounded = true;
      return;
    }
    // Never rewind twice in a row: that is how a rescue becomes a loop.
    if (this.rescueCd > 0) return;
    this.rescueCd = 1.5;
    this.follow.active = false;
    const p = this.player;
    const pad = this.world.petalRescue(p.s);
    const ground = this.world.groundHeight(pad.s);
    p.s = pad.s - 0.9;
    p.lane = pad.lane == null ? 0 : pad.lane;
    p.lanePos = p.lane * LANE_W;
    p.y = ground + 0.2;
    p.vy = 0;
    p.grounded = true;
    p.jumps = 0;
    p.slide = 0;
    // The way back is a slide, corner, tunnel, loop and cliff onto the trail.
    const padPiece = this.world.pieceAt(pad.s);
    if (padPiece) this.world.planRecoveryRoute(padPiece.s1);
    this.syncPlayer();
    this.snapCamera();
    this.petalBounce();
  }

  /** The chocolate petal trampoline: bounces the Puffle up, never through. */
  petalBounce() {
    const p = this.player;
    p.vy = 13.6;
    p.grounded = false;
    p.jumps = 0;
    p.invuln = Math.max(p.invuln || 0, 1.6);
    this.squash = 1.2;
    this.shake = Math.max(this.shake, 0.35);
    this.particles.burst(p.x, p.y + 0.2, p.z, 20, {
      colors: [0x5a2c1a, 0xffc15c, 0xffe9c4],
      speed: 3.4,
      size: 0.6,
      life: 0.6,
      gravity: -3,
    });
    this.ui.toast('CHOCOLATE PETAL · BOUNCED BACK', 'good');
    this.audio.play('bounce', { rate: 1.18, gain: 0.88 });
  }

  /* Double tap / F: rainbow shockwave that vacuums nearby loot. */
  useSpecial() {
    if (this.state !== 'playing' || this.specialCd > 0) return false;
    const p = this.player;
    this.specialCd = 5;
    p.vy = JUMP_V * 1.15;
    p.grounded = false;
    p.jumps = Math.max(p.jumps, 1);
    this.squash = 1.22;
    let got = 0;
    for (const pk of this.world.pickups) {
      if (pk.taken) continue;
      if (pk.s < p.s - 7 || pk.s > p.s + 10) continue;
      if (pk.kind === 'power') continue;
      this.collect(pk);
      got += 1;
    }
    // Bounce Back: the whole map rocks left and right under you.
    this.startMapBounce(4);
    this.ui.toast(`RAINBOW BOUNCE \u00b7 MAP SWINGS LEFT-RIGHT${got ? ' \u00b7 +' + got : ''}`, 'good');
    this.audio.play('coin', { rate: 0.72, gain: 1 });
    this.particles.burst(p.x, p.y + 0.5, p.z, 44, {
      colors: [0xff8fc2, 0xffe27a, 0x8ff0ff, 0x8ff0a8, 0xc6a8ff],
      speed: 6.5,
      size: 1.05,
      life: 1.15,
      gravity: -1.2,
    });
    return true;
  }

  /** The bounce-back technique: four full left-to-right swings of the map. */
  startMapBounce(swings = 4) {
    this.mapBounceT = swings * 0.47;
    this.mapBouncePhase = 0;
    this.shake = Math.max(this.shake, 0.2);
    this.audio.play('jump', { rate: 0.7, gain: 0.9 });
  }

  collectPickups() {
    const p = this.player;
    const magnet =
      this.power.magnet > 0
      || this.magnetised
      || this.launchRide.active
      || this.move.state === 'roll'
      || this.move.state === 'dash'
      || this.fever.active;
    const reachS = magnet ? 2.4 : 0.95;
    const reachX = magnet ? 2.3 : 0.9;
    const reachY = magnet ? 2.3 : 1.25;
    // Holo Fever pulls from a while away, like the plan's wide magnet.
    const feverS = magnet ? reachS : FEVER.magnet * 0.5;
    if (this.power.pollenBurst > 0 && this.pollenTick <= 0) {
      this.pollenTick = 0.55;
      for (const pk of this.world.pickups) {
        if (pk.taken || pk.kind === 'power') continue;
        if (pk.s < p.s - 2 || pk.s > p.s + 19) continue;
        this.collect(pk);
      }
    }
    for (const pk of this.world.pickups) {
      if (pk.taken) continue;
      // Fever pulls coins from a longer way down the road itself.
      if (Math.abs(pk.s - p.s) > (this.fever.active ? Math.max(reachS, feverS) : reachS)) continue;
      if (Math.abs(pk.lane * LANE_W - p.lanePos) > reachX) continue;
      // Compare against the pickup's world height, not its deck offset.
      if (Math.abs(pk.baseY - (p.y + 0.6)) > reachY) continue;
      this.collect(pk);
    }
  }

  /** A fast-food or sweets pickup: coins, points, and a short power when it has one. */
  collectFood(food, at) {
    this.coins += food.coins;
    this.pickupPoints += food.points * this.mult;
    this.addCombo();
    let tag = '';
    if (food.power) {
      const { kind, duration } = food.power;
      this.power[kind] = Math.max(this.power[kind] || 0, duration);
      tag = ` · ${(POWERUPS[kind]?.name || kind).toUpperCase()}`;
      this.ui.setPowers(this.power);
    }
    this.ui.toast(`${food.name.toUpperCase()} · +${food.coins}${tag}`, 'good');
    this.audio.play('coin', { rate: 1.1, gain: 0.9 });
    this.particles.burst(at.x, at.y, at.z, 18, {
      colors: [food.color, 0xffffff],
      speed: 3.4,
      size: 0.8,
      life: 0.75,
      gravity: -1.4,
    });
    this.squash = 1.08;
  }

  collect(pk) {
    pk.taken = true;
    const at = pk.mesh.position;
    if (pk.kind === 'chest') {
      // Keep the chest in view briefly so its hinged lid visibly flips open.
      pk.opening = true;
      pk.openT = 0;
      pk.mesh.visible = true;
      const coins = 40 + Math.floor(Math.random() * 31);
      const blossoms = 2 + Math.floor(Math.random() * 3);
      this.coins += coins;
      this.blossoms += blossoms;
      this.pickupPoints += 120 * this.mult;
      this.addCombo();
      const rareEgg = Math.random() < 0.08;
      if (rareEgg) this.save.addEgg('rare');
      this.audio.play('coin', { rate: 0.72, gain: 1.15 });
      this.particles.burst(at.x, at.y + 0.35, at.z, 34, {
        colors: [0xffd45e, 0xfff2b2, 0xff9fd6, 0x9ff5ff, 0xffffff],
        speed: 4.8,
        size: 0.95,
        life: 1.0,
        gravity: -1.4,
      });
      this.ui.refreshWallet?.(this.save.d);
      this.ui.toast(`SECRET CHEST · +${coins} STARS · +${blossoms} GEMS${rareEgg ? ' · RARE EGG!' : ''}`, 'good');
      this.save.missionProgress('pickups', 1);
      return;
    }
    pk.mesh.visible = false;
    if (this.ride && pk.kind === 'coin') this.ride.stars = (this.ride.stars || 0) + 1;

    const food = foodOf(pk.kind);
    if (food) {
      this.collectFood(food, at);
      return;
    }

    if (pk.kind === 'cap') {
      // Spare caps swap you into a different ability for the rest of the level.
      const others = CAPS.filter((c) => c.id !== this.cap);
      const def = others[Math.floor(Math.random() * others.length)] || CAPS[0];
      this.applyCap(def.id, { announce: true });
      this.pickupPoints += 90 * this.mult;
      this.audio.play('coin', { rate: 1.15, gain: 1 });
      this.particles.burst(at.x, at.y, at.z, 26, {
        colors: [new THREE.Color(def.color).getHex(), new THREE.Color(def.glow).getHex(), 0xffffff],
        speed: 4.2,
        size: 0.85,
        life: 0.85,
        gravity: -1.6,
      });
      this.ui.refreshWallet?.(this.save.d);
      this.ui.toast(`CAP · ${def.name.toUpperCase()}`, 'good');
      return;
    }

    if (pk.kind === 'mystery') {
      this.openMystery();
      return;
    }

    if (pk.kind === 'booster') {
      this.save.d.boosters = (this.save.d.boosters || 0) + 1;
      this.pickupPoints += 60 * this.mult;
      this.addCombo();
      this.ui.toast('STAR BOOSTER · +1', 'good');
      this.audio.play('coin', { rate: 1.35, gain: 1 });
      this.particles.burst(at.x, at.y, at.z, 24, {
        colors: [0xffe9a8, 0xffd34a, 0xffffff],
        speed: 4.2,
        size: 0.85,
        life: 0.9,
        gravity: -0.8,
      });
      this.ui.refreshWallet(this.save.d);
      return;
    }

    if (pk.kind === 'key') {
      this.save.d.keys = (this.save.d.keys || 0) + 1;
      this.pickupPoints += 80 * this.mult;
      this.addCombo();
      this.ui.toast('SPIRIT KEY · REVIVE +1', 'good');
      this.audio.play('coin', { rate: 0.85, gain: 1 });
      this.particles.burst(at.x, at.y, at.z, 20, {
        colors: [0xffe27a, 0xffd34a, 0xffffff],
        speed: 3.6,
        size: 0.8,
        life: 0.8,
        gravity: -1.4,
      });
      this.ui.refreshWallet(this.save.d);
      return;
    }

    if (pk.kind === 'treat') {
      const liquid = this.world.liquidFor();
      // Richer realms pour a richer drink: the deeper you are, the more it gives.
      const gems = 1 + (this.biome % 3);
      this.coins += 30;
      this.blossoms += gems;
      // A realm drink patches you up with a fresh shield: one hit is brushed off.
      this.power.shield = Math.max(this.power.shield, 9);
      this.addCombo();
      this.pickupPoints += 60 * this.mult;
      this.ui.setPowers(this.power);
      this.ui.toast(`${liquid.name.toUpperCase()} · SHIELD · +30 STARS +${gems} GEMS`, 'good');
      this.audio.play('coin', { rate: 1.15, gain: 0.9 });
      this.particles.burst(at.x, at.y, at.z, 22, {
        colors: [liquid.color, liquid.foam, 0xffffff],
        speed: 3.4,
        size: 0.8,
        life: 0.75,
        gravity: -1.6,
      });
      this.squash = 1.12;
      return;
    }

    if (pk.kind === 'egg') {
      const tiers = ['common', 'rare', 'epic', 'legendary'];
      let tier = this.cosmosWorldId ? 'cosmos' : (pk.tier || 'common');
      const index = tiers.indexOf(tier);
      if (index >= 0 && index < tiers.length - 1 && Math.random() < this.save.d.habitatLevel * 0.035) {
        tier = tiers[index + 1];
      }
      this.save.addEgg(tier);
      this.addCombo();
      this.pickupPoints += 35 * this.mult;
      this.audio.play('coin', { rate: 1.2, gain: 0.9 });
      this.particles.burst(at.x, at.y, at.z, 18, {
        colors: [0xffffff, 0xffd36e, 0xc6a8ff, 0x8ff0ff],
        speed: 3.2,
        size: 0.8,
        life: 0.75,
        gravity: -1.5,
      });
      this.ui.toast(`${tier.toUpperCase()} EGG · HATCHERY`, 'good');
      this.save.missionProgress('pickups', 1);
    } else if (pk.kind === 'gem') {
      // Gems found in the air pay three times over.
      const airGem = this.launchRide.active ? this.launchRide.cfg.airGem || 1 : 1;
      if (this.launchRide.active) this.launchRide.loot.gems += airGem;
      this.blossoms += (this.power.crystalBooster > 0 ? 2 : 1) * airGem;
      if (this.power.collector > 0) {
        this.save.d.crystals = (this.save.d.crystals || 0) + 1;
        this.ui.refreshWallet(this.save.d);
      }
      this.addCombo();
      this.pickupPoints += 20 * this.mult * airGem;
      // Say the name of the gem you found, once per short burst of pickups.
      if (!(this.gemToastT > 0)) {
        this.gemToastT = 1.4;
        this.ui.toast('GEM · +1', 'good');
      }
      this.audio.play('coin', { rate: 0.98 + Math.random() * 0.12, gain: 0.8 });
      this.particles.burst(at.x, at.y, at.z, 12, {
        colors: [0xffb3d4, 0xffe0ef, 0xffd36e],
        speed: 2.6,
        size: 0.65,
        life: 0.6,
        gravity: -2,
      });
      this.announceMissions(this.save.missionProgress('blossoms', 1));
      this.save.missionProgress('pickups', 1);
    } else if (pk.kind === 'coin') {
      const elements = new Set(this.teamed.map((id) => getSpecies(id).element));
      const diverseSquad = elements.size >= 3 ? 0.1 : 0;
      const prismaticSquad = ['lava', 'frost', 'crystal'].every((element) => elements.has(element)) ? 0.15 : 0;
      const habitatBonus = 1 + this.save.d.habitatLevel * 0.03;
      const bonus = (1 + this.teamed.length * 0.06 + diverseSquad + prismaticSquad) * habitatBonus;
      const wide = (this.power.doubleRewards > 0 ? 2 : 1) * (this.power.luckyStar > 0 ? 1.5 : 1);
      const mega = this.power.megaCoin > 0 ? 5 : 1;
      const rush = this.power.goldRush > 0 ? 5 : 1;
      // Coins found in flight pay the ride's own air-loot multiplier.
      const airCoins = this.launchRide.active ? this.launchRide.cfg.airCoin || 1 : 1;
      if (this.launchRide.active) this.launchRide.loot.coins += airCoins;
      const payout = bonus * wide * mega * rush * airCoins * (this.skill === 'Coin Burst' ? 1.15 : 1) + this.coinRemainder;
      const wholeCoins = Math.floor(payout);
      this.coinRemainder = payout - wholeCoins;
      this.coins += Math.max(1, Math.round(wholeCoins * (this.cap === 'sugar' ? 1.5 : 1)));
      // Diamonds drop from every paid coin while the fever burns.
      if (this.fever.active) this.gems += 1;
      // One diamond every four coins of the run.
      this.diamonds += 1;
      while (this.diamonds >= 4) {
        this.diamonds -= 4;
        this.gems += 1;
      }
      if (this.fever.add(FEVER.chargePerCoin)) this.ui.toast('HOLO FEVER!', 'good');
      if (mega > 1) {
        this.particles.burst(at.x, at.y, at.z, 14, {
          colors: [0xffd34a, 0xfff3b0, 0xffffff],
          speed: 3.4,
          size: 0.9,
          life: 0.6,
          gravity: -2,
        });
      }
      if (this.power.tripleXp > 0) this.save.addPetXp(this.save.d.selectedSpecies, 3);
      this.addCombo();
      this.pickupPoints += 10 * this.mult;
      this.audio.play('coin', { rate: 1.06 + Math.random() * 0.1, gain: 0.7 });
      this.particles.burst(at.x, at.y, at.z, 8, {
        colors: [0xffd84a, 0xffffff, 0xfff3b0],
        speed: 2.4,
        size: 0.6,
        life: 0.5,
        gravity: -2,
      });
      this.announceMissions(this.save.missionProgress('coins', 1));
      this.save.missionProgress('pickups', 1);
    } else if (pk.kind === 'realmcoin') {
      // Realm coins are the level's own currency coin: worth far more.
      const wide = this.power.doubleRewards > 0 ? 2 : 1;
      const rush = this.power.goldRush > 0 ? 5 : 1;
      const gained = Math.max(10, Math.round((25 + this.teamed.length * 2) * wide * rush));
      this.coins += gained;
      this.addCombo();
      this.pickupPoints += 60 * this.mult;
      this.audio.play('coin', { rate: 0.82, gain: 1 });
      this.particles.burst(at.x, at.y, at.z, 20, {
        colors: [0xffffff, 0xffd36e, 0xc6a8ff, 0x8ff0ff],
        speed: 3.8,
        size: 0.8,
        life: 0.7,
        gravity: -2,
      });
      this.ui.toast(`REALM COIN +${gained}`, 'good');
      this.announceMissions(this.save.missionProgress('coins', 1));
      this.save.missionProgress('pickups', 1);
    } else if (pk.kind === 'power') {
      this.applyPower(pk.powerKind, pk);
    }
  }

  addCombo() {
    this.combo += 1;
    this.comboT = 3.2;
    this.mult = Math.min(8, 1 + Math.floor(this.combo / 10));
  }

  applyPower(kind, pk) {
    let def = POWERUPS[kind];
    if (!def) return;
    // Candy Rush power-ups reuse an existing effect; the alias says which one.
    if (def.alias && POWERUPS[def.alias]) {
      kind = def.alias;
      def = POWERUPS[kind];
    }
    const at = pk.mesh.position;
    this.particles.burst(at.x, at.y, at.z, 22, {
      colors: [def.color, 0xffffff],
      speed: 3.6,
      size: 0.9,
      life: 0.8,
      gravity: -1,
    });
    this.audio.play('coin', { rate: 0.8, gain: 1 });

    if (kind === 'warp') {
      this.power.warp = def.duration;
      const p = this.player;
      p.s += 55;
      this.distance = p.s;
      p.invuln = Math.max(p.invuln, 1.2);
      this.world.update(p.s);
      this.world.clearAhead(p.s - 4, 10);
      this.syncPlayer();
      this.ui.toast('GALAXY WARP · +55m', 'good');
      this.particles.burst(p.x, p.y + 0.7, p.z, 34, {
        colors: [0xa89aff, 0xffffff, 0xffd6ff],
        speed: 6,
        size: 1,
        life: 1,
        gravity: -1,
      });
    } else if (kind === 'rocket') {
      this.power.rocket = def.duration;
      this.player.invuln = Math.max(this.player.invuln, def.duration);
      this.player.vy = JUMP_V * 1.15;
      this.player.grounded = false;
      this.ui.toast(def.name.toUpperCase(), 'good');
    } else if (kind === 'berry') {
      const p = this.player;
      let cleared = 0;
      for (const o of this.world.obstacles) {
        if (o.cleared || o.s < p.s - 2 || o.s > p.s + 26) continue;
        this.smash(o);
        cleared += 1;
      }
      this.shake = Math.max(this.shake, 0.5);
      this.ui.toast(cleared ? `BOOMBERRY · ${cleared} CLEARED` : 'BOOMBERRY · BOOM!', 'good');
    } else if (kind === 'coinStorm') {
      this.power.coinStorm = def.duration;
      this.coinStormTick = 0;
      this.ui.toast('COIN STORM · A RAIN OF STARS', 'good');
    } else if (kind === 'autopilot') {
      this.power.autopilot = def.duration;
      this.autopilotTick = 0;
      this.ui.toast('AUTO PILOT · IT STEERS FOR YOU', 'good');
    } else if (kind === 'pogo') {
      this.power.pogo = def.duration;
      this.player.vy = Math.max(this.player.vy, JUMP_V * 0.9);
      this.player.grounded = false;
      this.ui.toast('POGO BOOTS · BOUNCE BOUNCE BOUNCE', 'good');
    } else if (kind === 'bulldoze') {
      this.power.bulldoze = def.duration;
      this.ui.toast('BULLDOZE · RUN THROUGH HAZARDS', 'good');
    } else if (kind === 'freeze') {
      this.power.freeze = def.duration;
      this.slowT = Math.max(this.slowT, def.duration);
      this.ui.toast(def.name.toUpperCase(), 'good');
    } else if (kind === 'pollenBurst') {
      this.power.pollenBurst = def.duration;
      this.pollenTick = 0;
      this.ui.toast('POLLEN BURST · LOOT BLOOMS TO YOU', 'good');
    } else if (kind === 'tidalFloat') {
      this.power.tidalFloat = def.duration;
      this.player.y = Math.max(this.player.y, 2.45);
      this.player.vy = 0;
      this.player.grounded = false;
      this.ui.toast('TIDAL FLOAT · GLIDE OVER HAZARDS', 'good');
    } else if (kind === 'candyBurst') {
      this.power.candyBurst = def.duration;
      this.candyBurstTick = 0;
      this.ui.toast('CANDY CASCADE · A TRAIL OF COINS', 'good');
    } else if (kind === 'roll') {
      if (this.power.roll <= 0) this.rollAngle = 0;
      this.power.roll = def.duration;
      this.rollTrailT = 0;
      this.ui.toast('PUFFLE ROLL · CRASH THROUGH HAZARDS', 'good');
    } else if (kind === 'sonic') {
      this.power.sonic = def.duration;
      this.sonicTrailT = 0;
      this.puffleTint = null;
      this.cachePuffleTint();
      this.ui.toast('SONIC ZOOM · FULL THROTTLE', 'good');
      this.audio.play('coin', { rate: 1.5, gain: 0.9 });
    } else if (kind === 'zipline') {
      this.startZipRide();
    } else if (kind === 'ghostBane') {
      this.banishGhost();
    } else if (kind === 'dash') {
      this.power.dash = def.duration;
      this.power.boost = Math.max(this.power.boost, def.duration);
      this.player.invuln = Math.max(this.player.invuln || 0, 1.2);
      this.ui.toast(def.name.toUpperCase(), 'good');
    } else {
      this.power[kind] = def.duration;
      this.ui.toast(def.name.toUpperCase(), 'good');
    }
    this.ui.setPowers(this.power);
  }

  /* ── zip line, sonic zoom and burning rubber ───────────────── */

  /** Hook onto a cable strung over the trail and ride the rest of the level. */
  startZipRide() {
    const p = this.player;
    this.zipRide.active = true;
    this.zipRide.t = 0;
    this.zipRide.biome = this.world.biomeIndex;
    p.grounded = false;
    p.vy = 0;
    p.slide = 0;
    p.invuln = Math.max(p.invuln, 2);
    this.zipCableT = 0;
    this.buildZipCable();
    this.ui.toast('ZIP LINE · RIDE THE WHOLE LEVEL', 'good');
    this.audio.play('jump', { rate: 1.35, gain: 0.8 });
    this.particles.burst(p.x, p.y + 0.6, p.z, 26, {
      colors: [0x8ff0ff, 0xffffff, 0xffe23a],
      speed: 4.2,
      size: 0.8,
      life: 0.8,
      gravity: -1.5,
    });
  }

  stepZipRide(dt) {
    const p = this.player;
    const ride = this.zipRide;
    ride.t += dt;
    p.invuln = Math.max(p.invuln, 0.8);
    p.grounded = false;
    p.vy = 0;
    p.slide = 0;
    p.jumps = 0;
    // Sweep the lanes so the ride carries you all over the trail.
    p.lane = Math.max(-(this.world.laneCount - 1) / 2, Math.min((this.world.laneCount - 1) / 2, Math.round(Math.sin(ride.t * 0.62) * 1.35)));
    this.zipCableT -= dt;
    if (this.zipCableT <= 0) {
      this.zipCableT = 0.22;
      this.buildZipCable();
    }
    if (this.world.biomeIndex !== ride.biome) this.endZipRide();
  }

  endZipRide() {
    if (!this.zipRide.active) return;
    this.zipRide.active = false;
    if (this.zipCable) this.zipCable.visible = false;
    const p = this.player;
    p.y = this.world.groundHeight(p.s);
    p.vy = 0;
    p.grounded = true;
    p.jumps = 0;
    p.invuln = Math.max(p.invuln, 1.3);
    this.squash = 0.9;
    this.particles.burst(p.x, p.y + 0.2, p.z, 16, {
      colors: [0x8ff0ff, 0xffffff],
      speed: 3,
      size: 0.7,
      life: 0.6,
      gravity: -2,
    });
    this.audio.play('jump', { rate: 0.9, gain: 0.7 });
    this.ui.toast('ZIP LINE · DROP IN', 'good');
  }

  /** A glowing cable drawn over the next stretch of trail. */
  buildZipCable() {
    if (!this.zipCable) {
      const cableTone = this.world.biome?.crystal || 0x8ff0ff;
      const material = new THREE.MeshStandardMaterial({
        color: new THREE.Color(cableTone).multiplyScalar(0.62),
        emissive: cableTone,
        emissiveIntensity: 0.9,
        roughness: 0.4,
      });
      this.zipCable = new THREE.Mesh(new THREE.BufferGeometry(), material);
      this.zipCable.frustumCulled = false;
      this.scene.add(this.zipCable);
    }
    const cableTone = this.world.biome?.crystal || 0x8ff0ff;
    this.zipCable.material.color.set(cableTone).multiplyScalar(0.62);
    this.zipCable.material.emissive.set(cableTone);
    const p = this.player;
    const points = [];
    for (let d = -12; d <= 110; d += 4) {
      const s = p.s + d;
      const progress = (d + 12) / 122;
      const lift = ziplineCableLift(this.world.biome?.id, progress);
      points.push(this.world.pointAt(s, 0, this.world.groundHeight(s) + ZIP_HEIGHT + 0.42 + lift));
    }
    this.zipCable.geometry.dispose();
    this.zipCable.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 48, 0.055, 5, false);
    this.zipCable.visible = true;
  }

  /** Remember the Puffle's own colours so Sonic can turn it yellow. */
  cachePuffleTint() {
    this.puffleTint = [];
    if (!this.puffle) return;
    const seen = new Set();
    this.puffle.root.traverse((o) => {
      const material = o.material;
      if (!material || !material.color || material.isSpriteMaterial) return;
      if (seen.has(material)) return;
      seen.add(material);
      this.puffleTint.push({ material, base: material.color.clone() });
    });
  }

  tintPuffle(k) {
    if (!this.puffleTint) this.cachePuffleTint();
    if (!this.puffleTint.length) return;
    const yellow = new THREE.Color(0xffe23a);
    for (const entry of this.puffleTint) {
      entry.material.color.copy(entry.base).lerp(yellow, k);
    }
  }

  /** A rubber mark left on the deck while the Puffle rolls. */
  spawnSkid() {
    if (!this.skidPool) {
      this.skidPool = [];
      const geometry = new THREE.PlaneGeometry(0.52, 1.5);
      for (let i = 0; i < 28; i++) {
        const material = new THREE.MeshBasicMaterial({
          color: 0x1b1b22,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.rotation.x = -Math.PI / 2;
        mesh.visible = false;
        this.scene.add(mesh);
        this.skidPool.push({ mesh, t: 0 });
      }
    }
    let slot = this.skidPool.find((mark) => mark.t <= 0);
    if (!slot) slot = this.skidPool.reduce((a, b) => (a.t < b.t ? a : b));
    const p = this.player;
    const f = this.world.frameAt(p.s);
    slot.t = 1.7;
    slot.mesh.visible = true;
    slot.mesh.position.set(p.x, this.world.groundHeight(p.s) + 0.035, p.z + 0.15);
    slot.mesh.quaternion.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    slot.mesh.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), -f.yaw);
    slot.mesh.material.opacity = 0.6;
    // Skid marks take on the colour of the ground they are left on.
    const groundMat = this.splatMaterialFor(null);
    const tone = (SPLAT_MATERIALS[groundMat] || SPLAT_MATERIALS.rock)[0];
    slot.mesh.material.color.set(tone).multiplyScalar(0.58);
    if (groundMat === 'water') {
      this.particles.burst(p.x, this.world.groundHeight(p.s) + 0.12, p.z + 0.2, 6, {
        colors: SPLAT_MATERIALS.water,
        speed: 2.6,
        size: 0.5,
        life: 0.4,
        gravity: -3.4,
      });
    }
  }

  updateSkids(dt) {
    if (!this.skidPool) return;
    for (const mark of this.skidPool) {
      if (mark.t <= 0) continue;
      mark.t -= dt;
      if (mark.t <= 0) {
        mark.t = 0;
        mark.mesh.visible = false;
        mark.mesh.material.opacity = 0;
        continue;
      }
      mark.mesh.material.opacity = 0.6 * Math.min(1, mark.t / 1.1);
    }
  }

  damage(o) {
    const p = this.player;
    if (p.invuln > 0) return;
    const at = this.world.pointAt(o.s, o.lane ?? 0, 0.7);
    this.faceSplat(this.splatMaterialFor(o));

    if (this.power.shield > 0) {
      this.power.shield = 0;
      p.invuln = 1.4;
      this.shake = 0.7;
      this.ui.setPowers(this.power);
      this.ui.toast('SHIELD BLOCKED', 'good');
      this.particles.burst(at.x, at.y, at.z, 24, {
        colors: [0x7ee6ff, 0xffffff],
        speed: 4.4,
        size: 0.9,
        life: 0.8,
        gravity: -3,
      });
      this.audio.play('jump', { rate: 1.2, gain: 0.8 });
      return;
    }

    if (this.board.active) {
      this.board.active = false;
      this.board.t = 0;
      this.board.used = true;
      if (this.boardMesh) this.boardMesh.visible = false;
      p.invuln = 1.6;
      this.shake = 0.8;
      this.ui.toast('BOARD CRACKED', 'bad');
      this.particles.burst(at.x, at.y, at.z, 26, {
        colors: [0xffb3d4, 0xffffff, 0xff6fa8],
        speed: 4.6,
        size: 0.9,
        life: 0.8,
        gravity: -3,
      });
      this.audio.play('jump', { rate: 0.6, gain: 0.9 });
      return;
    }

    this.shake = 0.95;
    this.squash = 0.84;
    this.combo = 0;
    this.comboT = 0;
    this.mult = 1;
    this.ui.flashDamage();
    this.ui.toast('HIT · RUN OVER', 'bad');
    this.audio.play('crash', { rate: 1, gain: 0.95 });
    this.particles.burst(at.x, at.y, at.z, 20, {
      colors: [0xff5f8f, 0xffffff, 0xffb0c4],
      speed: 4,
      size: 0.7,
      life: 0.7,
      gravity: -5,
    });
    this.die('hit');
  }

  collectGates() {
    const p = this.player;
    for (const g of this.world.gates) {
      if (g.passed || p.s < g.s) continue;
      g.passed = true;
      this.gateCount += 1;
      this.gems += 2;
      this.diamonds = (this.diamonds || 0) + 2;
      if (this.fever.add(FEVER.chargePerGate)) this.ui.toast('HOLO FEVER!', 'good');
      this.levelStartS = g.s;
      const nextGate = this.world.gates.find((gate) => !gate.passed && gate.s > g.s);
      this.levelLength = nextGate ? nextGate.s - g.s : STAGE_LENGTH;
      this.blossoms += 3;
      const cleared = this.world.biome || BIOMES[this.biome];
      this.save.d.mastery = this.save.d.mastery || {};
      this.save.d.mastery[cleared.id] = (this.save.d.mastery[cleared.id] || 0) + 1;
      // Clearing a level hands over its collectible badge the first time.
      const newBadge = this.save.awardBadge(cleared.id);
      if (newBadge) {
        this.particles.burst(p.x, p.y + 1.5, p.z - 1, 26, {
          colors: [0xffd34a, 0xffffff, 0xffb3e0],
          speed: 4.2,
          size: 0.9,
          life: 1,
          gravity: -1.2,
        });
      }
      // Every portal carries the run on, though not always to the next realm.
      const nextIndex = this.rollPortalTarget();
      if (this.portalBonusGems > 0) {
        this.gems += this.portalBonusGems;
        this.diamonds += this.portalBonusGems;
        this.blossoms += 2;
        this.ui.toast(`SECRET DETOUR · +${this.portalBonusGems} GEMS`, 'good');
      }
      this.enterLevel(nextIndex, newBadge ? cleared : null);
      if (this.portalTrick) {
        this.ui.toast(this.portalTrick, 'good');
        this.portalTrick = null;
      }
      this.weather = null;
      this.weatherT = 0;
      this.audio.play('coin', { rate: 0.7, gain: 1 });
      this.shake = 0.4;
      this.particles.burst(p.x, p.y + 1.2, p.z - 1, 46, {
        colors: [0xffb3e0, 0xffffff, 0xffd36e, 0xbfa8ff],
        speed: 6,
        size: 1.1,
        life: 1.2,
        gravity: -1.5,
      });
      this.announceMissions(this.save.missionProgress('gates', 1));
      this.ui.setPowers(this.power);
    }
  }

  /* ── ghost racing ──────────────────────────────────────────── */

  /** Race the fastest recorded pace from an earlier run. */
  initGhost() {
    this.ghostRec = { t: 0, s: [], l: [] };
    const g = this.save.d.ghost;
    if (!g || !Array.isArray(g.s) || g.s.length < 4) return;
    const ghostSpecies = getSpecies(g.species || this.save.d.selectedSpecies);
    const handle = buildPuffle(ghostSpecies, this.characterModel(ghostSpecies));
    if (handle.shadow) handle.shadow.visible = false;
    handle.pivot.traverse((o) => {
      if (o.material) {
        o.material = o.material.clone();
        o.material.transparent = true;
        o.material.opacity = Math.min(o.material.opacity ?? 1, 0.32);
        o.material.depthWrite = false;
      }
      o.castShadow = false;
    });
    handle.pivot.visible = false;
    this.scene.add(handle.pivot);
    this.ghost = {
      handle,
      s: g.s,
      l: Array.isArray(g.l) ? g.l : [],
      d: g.d || 0,
      idx: 0,
      shown: false,
    };
  }

  disposeGhost() {
    if (!this.ghost) return;
    this.scene.remove(this.ghost.handle.pivot);
    disposePuffle(this.ghost.handle);
    this.ghost = null;
  }

  /** Which material an obstacle smacks the Puffle with. */
  splatMaterialFor(o) {
    const k = o?.kind || '';
    const id = this.world.biome.id;
    if (['boulder', 'block', 'spikes', 'bounceRune'].includes(k)) {
      if (['volcano', 'chocolatelava', 'obsidian', 'mesa'].includes(id)) return 'lava';
      if (['candy', 'donut', 'gummy', 'lollipop', 'caneforest', 'honeycomb', 'berry', 'sakura'].includes(id)) return 'candy';
      if (id === 'chocolate') return 'chocolate';
      if (['frost', 'glacier', 'mint', 'tundra', 'saltflat'].includes(id)) return 'snow';
      if (['celestial', 'galaxy', 'luckygalaxy', 'starlit', 'nebula', 'rift'].includes(id)) return 'stars';
      if (['ocean', 'coral', 'biolum', 'mangrove', 'geyser', 'riceterrace'].includes(id)) return 'water';
      if (['palmie', 'spirit', 'citrus', 'tropical', 'savanna', 'maple', 'lavender', 'cloudforest', 'bamboo', 'cake'].includes(id)) return 'grass';
      return 'rock';
    }
    if (k === 'tree' || k === 'branch') return 'leaves';
    if (k === 'meatball') return 'food';
    if (k === 'petal') return 'stars';
    if (k.includes('um') || k === 'lollipopBlock' || k === 'alienGummy') return 'candy';
    if (k.includes('hoco') || k.includes('choco')) return 'chocolate';
    if (k.startsWith('bounce')) return ['candy', 'donut', 'gummy', 'lollipop', 'caneforest'].includes(id) ? 'candy' : 'grass';
    if (['candy', 'donut', 'chocolate', 'gummy', 'lollipop', 'caneforest', 'honeycomb', 'berry', 'sakura'].includes(id)) return 'candy';
    if (['volcano', 'chocolatelava', 'obsidian', 'mesa'].includes(id)) return 'lava';
    if (['frost', 'glacier', 'mint', 'tundra', 'saltflat'].includes(id)) return 'snow';
    if (['celestial', 'galaxy', 'luckygalaxy', 'starlit', 'nebula', 'temple', 'dream', 'creator'].includes(id)) return 'stars';
    if (['ocean', 'coral', 'biolum', 'mangrove', 'geyser', 'riceterrace'].includes(id)) return 'water';
    if (['palmie', 'spirit', 'citrus', 'tropical', 'savanna', 'maple', 'lavender', 'cloudforest', 'bamboo'].includes(id)) return 'grass';
    return 'rock';
  }

  /** A cosmetic face-full of whatever was just hit. Never hurts. */
  faceSplat(material) {
    const colors = SPLAT_MATERIALS[material] || SPLAT_MATERIALS.rock;
    const p = this.player;
    if (p) {
      this.particles.burst(p.x, p.y + 1.05, p.z - 0.55, 18, {
        colors,
        speed: 5.4,
        size: 0.8,
        life: 0.55,
        gravity: -3,
      });
    }
    this.ui.splat?.(colors);
  }

  /** Ghost Bane: the pace ghost was never really there. */
  banishGhost() {
    this.ghostBanished = true;
    this.disposeGhost();
    this.ui.setGhost(null);
    this.ui.toast('GHOST BANE · IT WAS ONLY AN ILLUSION', 'good');
    const p = this.player;
    this.particles.burst(p.x, p.y + 1.2, p.z - 1, 30, {
      colors: [0xc6a8ff, 0xffffff, 0x8ff0ff],
      speed: 5,
      size: 0.9,
      life: 0.9,
      gravity: -1.5,
    });
  }

  stepGhost(dt) {
    const p = this.player;
    if (this.ghostRec) {
      this.ghostRec.t -= dt;
      if (this.ghostRec.t <= 0) {
        this.ghostRec.t += GHOST_STEP;
        // Keep the opening of the run: that is the part worth racing.
        if (this.ghostRec.s.length < 1600) {
          this.ghostRec.s.push(Math.round(p.s * 10) / 10);
          this.ghostRec.l.push(Math.round(p.lanePos * 100) / 100);
        }
      }
    }
    const g = this.ghost;
    if (!g) return;
    if (this.ghostBanished) {
      g.handle.pivot.visible = false;
      return;
    }
    if (this.state !== 'playing') {
      g.handle.pivot.visible = false;
      if (g.shown) {
        g.shown = false;
        this.ui.setGhost(null);
      }
      return;
    }
    g.idx = Math.min(g.s.length - 1, g.idx + dt / GHOST_STEP);
    const i = Math.floor(g.idx);
    const s = g.s[i];
    const lane = g.l[i] ?? 0;
    const at = this.world.pointAt(s, lane / LANE_W, 0);
    g.handle.pivot.position.set(at.x, this.world.groundHeight(s, lane), at.z);
    g.handle.pivot.rotation.y = Math.PI - this.world.frameAt(s).yaw;
    const gap = p.s - s;
    if (gap < -8 && !this.ghostWarned) {
      this.ghostWarned = true;
      this.ui.toast('YOUR GHOST IS AHEAD · IT IS ONLY AN ILLUSION', 'bad');
    }
    const visible = Math.abs(gap) < 90;
    g.handle.pivot.visible = visible;
    if (visible) {
      g.shown = true;
      this.ui.setGhost(gap);
    } else if (g.shown) {
      g.shown = false;
      this.ui.setGhost(null);
    }
  }

  /** Step through an open portal: same run, new level, straight into it. */
  enterLevel(index, badge = null) {
    if (this.cosmosWorldId) {
      this.cosmosWorldId = this.cosmosWorldId >= 10000 ? 1 : this.cosmosWorldId + 1;
      this.save.d.cosmosWorldId = this.cosmosWorldId;
      this.save.persist();
      this.biome = 0;
      this.realm = 0;
      this.stage = null;
      this.stageNo = BIOMES.length + this.cosmosWorldId;
      this.save.noteEntry(this.stageNo, this.save.d.selectedSpecies);
      this.world.setBiome(0, cosmosBiome(this.cosmosWorldId));
      this.applyRealmCap(0, { announce: true });
      this.applyRealmPuffle();
      this.onBiome?.(this.world.biome, true);
      this.audio.playBiomeMusic(this.world.biome, 0);
      this.ui.toast('GALAXY ' + Math.ceil(this.cosmosWorldId / 100) + ' · WORLD ' + this.cosmosWorldId + ' · ' + this.world.biome.name.toUpperCase(), 'good');
      this.particles.burst(this.player.x,this.player.y+1.1,this.player.z,30,{
        colors:[new THREE.Color(this.world.biome.crystal).getHex(),0xffffff,new THREE.Color(this.world.biome.grass).getHex()],
        speed:5,size:0.9,life:1.05,gravity:-1.4,
      });
      return;
    }
    this.biome = index;
    this.stage = isStageRealm(index) ? stageForRealm(index) : null;
    this.realm = index;
    this.stageNo = (this.stageNo || 1) + 1;
    this.save.noteEntry(this.stageNo, this.save.d.selectedSpecies);
    this.world.setBiome(index);
    // A new level, a new cap to carry through it. No banner, camera sweep or
    // pad ride on entry, so the next level is playable at once.
    this.applyRealmCap(index, { announce: true });
    this.applyRealmPuffle();
    this.onBiome?.(BIOMES[index], true);
    this.save.visitRealm(index);
    this.audio.playBiomeMusic(BIOMES[index], 0);
    this.ui.toast(
      badge
        ? `LEVEL ${index + 1} · BADGE COLLECTED · ${this.save.badgeCount()}/${BIOMES.length}`
        : `LEVEL ${index + 1} · ${BIOMES[index].name.toUpperCase()}`,
      'good'
    );
    this.particles.burst(this.player.x, this.player.y + 1.1, this.player.z, 30, {
      colors: [new THREE.Color(BIOMES[index].crystal).getHex(), 0xffffff, new THREE.Color(BIOMES[index].grass).getHex()],
      speed: 5,
      size: 0.9,
      life: 1.05,
      gravity: -1.4,
    });
  }

  announceMissions(list) {
    for (const m of list || []) {
      const parts = [];
      if (m.reward.coins) parts.push(`${m.reward.coins} stars`);
      if (m.reward.blossoms) parts.push(`${m.reward.blossoms} gems`);
      if (m.reward.keys) parts.push(`${m.reward.keys} token`);
      if (m.reward.shards) parts.push(`${m.reward.shards} shards`);
      if (m.reward.dust) parts.push(`${m.reward.dust} dust`);
      if (m.award?.name) parts.push(`${m.award.name} joined!`);
      this.ui.toast(`MISSION · ${parts.join(' + ')}`, 'good');
      this.ui.refreshWallet(this.save.d);
      this.ui.setMissions();
    }
  }

  emitTrail(dt) {
    const p = this.player;
    const trail = getTrail(this.save.d.selectedTrail);
    // The painted ground trail: a bright ribbon laid flat on the track
    // behind the runner, following their exact path through lane changes
    // and turns, tapering and fading at the tail. Every trail style uses
    // it; fire flickers along its edges, lightning zig-zags across it.
    if (!this.groundTrail) {
      this.groundTrail = new GroundTrail(this.scene, {
        maxPoints: RUSH_MODE.trailPoints,
        width: 0.66,
        spacing: 0.3,
      });
    }
    this.groundTrail.maxPoints = this.save.d.rushMode ? RUSH_MODE.trailPoints : 90;
    const groundY = this.world.groundHeight(p.s, p.lanePos);
    this.groundTrail.push(p.x, groundY, p.z, p.grounded);
    this.groundTrail.update(trail, this.time);
    // Particle accents stay low over the painted ribbon: flames lick up
    // from fire trails, sparks jump off lightning, petals and sparks drift
    // just above the paint instead of floating at body height.
    const effects = {
      petals: { spacing: 0.3, size: 0.22, life: 0.8, vy: 0.25, vz: 0.2, spread: 0.6, gravity: -0.7, drag: 1.1 },
      sparks: { spacing: 0.24, size: 0.15, life: 0.55, vy: 0.7, vz: 0.5, spread: 0.35, gravity: -3.0, drag: 2.2 },
      smoke: { spacing: 0.34, size: 0.3, life: 1.0, vy: 0.3, vz: 0.1, spread: 0.4, gravity: 0.2, drag: 0.7 },
      ribbon: { spacing: 0.26, size: 0.17, life: 0.65, vy: 0.35, vz: 0.45, spread: 0.55, gravity: -0.6, drag: 1.0 },
      confetti: { spacing: 0.3, size: 0.2, life: 0.8, vy: 0.5, vz: 0.3, spread: 0.8, gravity: -1.8, drag: 1.5 },
      embers: { spacing: 0.2, size: 0.17, life: 0.65, vy: 0.9, vz: 0.4, spread: 0.4, gravity: -2.4, drag: 2.0 },
      fire: { spacing: 0.14, size: 0.24, life: 0.55, vy: 1.5, vz: 0.35, spread: 0.42, gravity: 1.6, drag: 1.6 },
      lightning: { spacing: 0.16, size: 0.15, life: 0.34, vy: 1.1, vz: 0.6, spread: 0.85, gravity: -4.5, drag: 2.6 },
      bubbles: { spacing: 0.34, size: 0.24, life: 1.0, vy: 0.6, vz: 0.05, spread: 0.5, gravity: 0.7, drag: 0.5 },
      glitch: { spacing: 0.24, size: 0.17, life: 0.45, vy: 0.2, vz: 0.25, spread: 0.9, gravity: 0, drag: 3.0 },
      frost: { spacing: 0.28, size: 0.18, life: 0.9, vy: 0.3, vz: 0.3, spread: 0.5, gravity: -0.5, drag: 0.7 },
      orbit: { spacing: 0.24, size: 0.16, life: 0.7, vy: 0.45, vz: 0.4, spread: 0.6, gravity: -0.4, drag: 1.2 },
      rain: { spacing: 0.2, size: 0.14, life: 0.7, vy: 1.4, vz: 0.15, spread: 0.3, gravity: -4.2, drag: 1.5 },
    };
    const effect = effects[trail.effect] || effects.sparks;
    const prev = this.trailPrev || (this.trailPrev = { x: p.x, z: p.z });
    const moved = Math.hypot(p.x - prev.x, p.z - prev.z);
    prev.x = p.x;
    prev.z = p.z;
    if (moved > 4 || !p.grounded) {
      this.trailCarry = 0;
      return;
    }
    this.trailCarry = (this.trailCarry || 0) + moved;
    if (this.trailCarry < effect.spacing) return;
    let puffs = 0;
    while (this.trailCarry >= effect.spacing && puffs < 5) {
      this.trailCarry -= effect.spacing;
      puffs += 1;
    }
    for (let n = 0; n < puffs; n += 1) {
      const back = (puffs - 1 - n) * effect.spacing;
      const color = trail.colors[(Math.random() * trail.colors.length) | 0];
      this.particles.spawn(
        p.x + (Math.random() - 0.5) * effect.spread,
        groundY + 0.08 + Math.random() * 0.12,
        p.z + 0.3 + back + Math.random() * 0.1,
        (Math.random() - 0.5) * effect.spread,
        effect.vy + Math.random() * 0.35,
        effect.vz + Math.random() * 0.15,
        color,
        effect.size * (0.85 + Math.random() * 0.5),
        effect.life,
        effect.gravity,
        effect.drag
      );
    }
  }

  emitPetals(dt) {
    if (this.save.d.weatherEnabled === false) return;
    this.petalT -= dt;
    if (this.petalT > 0) return;
    const w = this.weatherDef();
    this.petalT = 0.11 / Math.max(0.4, w.density || 1);
    const p = this.player;
    const colors = (w.colors || [w.color, w.accent]).map((color) => parseInt(color.slice(1), 16));
    const fallingCandy = ['gumballs', 'gumdrops', 'chocochips', 'jellybeans', 'lollipops', 'meatballs', 'parmesan', 'popcorn', 'gummybears', 'leaves'].includes(w.kind);
    const sprinkle = w.kind === 'sprinkles';
    this.particles.spawn(
      p.x + (Math.random() - 0.5) * 16,
      p.y + Math.random() * 5 - 0.5,
      p.z - 4 - Math.random() * 22,
      fallingCandy ? (Math.random() - 0.5) * 1.8 : (Math.random() - 0.5) * (sprinkle ? 2.4 : 0.8),
      fallingCandy ? -1.6 - Math.random() * 1.2 : sprinkle ? -0.15 - Math.random() * 0.55 : -0.35 - Math.random() * 0.5,
      fallingCandy ? 4 + Math.random() * 4 : 0.4,
      colors[(Math.random() * colors.length) | 0],
      fallingCandy ? (w.kind === 'meatballs' ? 0.3 + Math.random() * 0.18 : w.kind === 'gummybears' ? 0.26 + Math.random() * 0.18 : 0.2 + Math.random() * 0.16) : sprinkle ? 0.09 + Math.random() * 0.08 : 0.15 + Math.random() * 0.12,
      fallingCandy ? 1.8 : 3.2,
      fallingCandy ? -0.5 : sprinkle ? -0.6 : 0,
      fallingCandy ? 0.12 : 0.2
    );
  }

  stepDead(dt) {
    this.deadT += dt;
    const p = this.player;
    if (this.deathReason === 'hotchocolate') {
      p.y = Math.max(-24, p.y - dt * 1.4);
      p.speed = Math.max(0, p.speed - dt * 12);
    } else if (this.deathReason === 'fall') {
      p.vy -= GRAVITY * 0.7 * dt;
      p.y = Math.max(-40, p.y + p.vy * dt);
    } else {
      p.speed = Math.max(0, p.speed - dt * 10);
      p.s += p.speed * dt * 0.35;
    }
    this.syncPlayer();
    if (!this.overShown && this.deadT > 0.9) {
      this.overShown = true;
      // A longer run pays more: a distance bonus lands on the results screen.
      const bonusBlossoms = Math.floor(this.distance / 100);
      const bonusCoins = Math.floor(this.distance / 8);
      this.blossoms += bonusBlossoms;
      this.coins += bonusCoins;
      // The bank was paid at the moment of the hit, before this bonus, so the
      // bonus is paid now instead of being lost.
      this.bankRun();
      // Clear the level banner and the run HUD so neither sits on the results.
      this.ui.clearRealmShift?.();
      this.ui.hideHud();
      this.ui.showOver({
        distance: Math.floor(this.distance),
        blossoms: this.blossoms,
        coins: this.coins,
        score: this.score,
        gates: this.gateCount,
        newBest: this.newBest,
        best: this.save.d.best,
        bestScore: this.save.d.bestScore,
        bankCoins: this.save.d.coins,
        revive: this.deathReason !== 'fall' && !this.revived && this.save.d.keys > 0,
        keys: this.save.d.keys,
        missions: this.save.d.missions,
        deathReason: this.deathReason,
        // The run ended on this one level: the results name it and nothing else.
        level: this.stageNo,
        levelName: this.world.biome.name,
      });
      this.ui.refreshWallet(this.save.d);
    }
    if ((this.deathReason === 'fall' || this.deathReason === 'hotchocolate') && this.deadT >= 4.6) this.home();
  }

  /* ── realms, weather, pets, wild hunts ─────────────────────── */

  tickRealm(dt) {
    if (this.save.d.weatherEnabled === false) {
      this.weather = null;
      this.weatherT = 0;
      return;
    }
    const realm = this.world.biome || BIOMES[this.biome % BIOMES.length];
    const list = realm.weather?.length ? realm.weather : Object.keys(WEATHERS);
    if (!this.weather) {
      // Every level opens under its own random sky.
      this.weather = list[Math.floor(Math.random() * list.length)];
      this.weatherT = 0;
    }
    this.weatherT += dt;
    // The sky keeps changing: a fresh weather roll every 18-26 seconds, always
    // from the realm's own set so the colours stay in that level's palette.
    if (this.weatherT > 18 + Math.random() * 8) {
      this.weatherT = 0;
      let next = list[Math.floor(Math.random() * list.length)];
      if (next === this.weather && list.length > 1) {
        next = list[(list.indexOf(next) + 1) % list.length];
      }
      this.weather = next;
      this.ui.toast(`WEATHER · ${next.toUpperCase()}`, 'good');
    }
  }

  weatherDef() {
    return (
      WEATHERS[this.weather] || {
        color: '#ffd6ee',
        accent: '#ffffff',
        speed: 6,
        density: 1,
        icon: '✦',
      }
    );
  }

  catchWild() {
    const luck = 1 + this.realm * 0.18 + (this.power.luckyStar > 0 ? 1.8 : 0);
    const wild = rollWild(this.biome, Math.random, luck);
    const fresh = this.save.catchPuffle(wild.id);
    this.wildCount += 1;
    this.pickupPoints += 150;
    this.ui.toast(`${wild.name.toUpperCase()} ${fresh ? 'JOINED THE HOLLOW' : 'SPOTTED'}`, 'good');
    this.audio.play('coin', { rate: 1.32, gain: 1 });
    const p = this.player;
    this.particles.burst(p.x, p.y + 1.2, p.z - 2, 32, {
      colors: [0xffffff, 0xffd6ee, 0xbfa8ff, 0x8ff0ff],
      speed: 4.6,
      size: 1.05,
      life: 1.15,
      gravity: -1,
    });
    this.announceMissions(this.save.missionProgress('wild', 1));
  }

  buildPets() {
    if (this.pets) {
      for (const pet of this.pets) {
        this.scene.remove(pet.pivot);
        disposePuffle(pet);
      }
    }
    this.pets = [];
    this.teamed = (this.save.d.team || []).slice(0, 5);
    for (const id of this.teamed) {
      const petSpecies = getSpecies(id);
      const pet = buildPuffle(petSpecies, this.characterModel(petSpecies));
      pet.spinAngle = 0;
      pet.spinTrailT = 0;
      pet.spinColor = parseInt((petSpecies.fluff || petSpecies.pal?.fluff || '#ffffff').slice(1), 16);
      pet.root.scale.setScalar(0.38);
      pet.pivot.visible = false;
      this.scene.add(pet.pivot);
      this.pets.push(pet);
    }
  }

  petBonus(id) {
    const stage = stageForXp(this.save.petXp(id));
    return 1 + (this.save.petXp(id) / 400) * 0.1 * stage.aura;
  }

  /* ── visuals ───────────────────────────────────────────────── */

  applyVisual(dt) {
    const p = this.player;
    if (this.pets) {
      for (let i = 0; i < this.pets.length; i++) {
        const pet = this.pets[i];
        if (this.state !== 'playing') {
          pet.pivot.visible = false;
          continue;
        }
        const a = this.time * 0.9 + i * 1.35;
      // Lanes and turns move side to side, so the orbit stays in two planes.
        const side = i % 2 === 0 ? -1 : 1;
        const ring = 1.25 + Math.floor(i / 2) * 0.4;
        pet.pivot.visible = true;
        // Spin-dash: while the run moves (and always while the player rolls,
        // dashes, slides or spins) each pet curls into a fast rolling ball
        // beside the player, with speed-line puffs in its own colour.
        const boost =
          this.move.state === 'roll' || this.move.state === 'rollJump' ||
          this.move.state === 'dash' || this.move.state === 'spin' ||
          this.power.roll > 0 || this.power.dash > 0 || p.slide > 0;
        const pose = petSpinPose({
          speed: p.speed || 0, boost, airborne: !p.grounded, index: i,
        });
        const hoverY = p.y + 1.35 + Math.sin(a * 1.6) * 0.16;
        const rollY = p.y + 0.34 + Math.abs(Math.sin(pet.spinAngle)) * 0.05;
        pet.pivot.position.set(
          p.x + side * ring + Math.cos(a) * 0.25 * (1 - pose.drop),
          hoverY + (rollY - hoverY) * pose.drop,
          p.z - 0.55 - Math.abs(Math.cos(a)) * 0.55 * (1 - pose.drop)
        );
        if (pose.spinning) {
          pet.spinAngle = advancePetSpin(pet.spinAngle, dt, pose.spinRate);
          pet.spinTrailT -= dt;
          if (pet.spinTrailT <= 0) {
            pet.spinTrailT = pose.trailEvery;
            const pos = pet.pivot.position;
            // Ground puffs under the rolling pet, not a cloud at body height.
            this.particles.burst(pos.x, p.y + 0.12, pos.z + 0.3, 2, {
              colors: [pet.spinColor, 0xffffff],
              speed: boost ? 3.2 : 2.2,
              size: 0.26,
              life: 0.32,
              gravity: 0,
            });
          }
        } else {
          pet.spinAngle = unwindPetSpin(pet.spinAngle, dt);
        }
        pet.root.rotation.x = pet.spinAngle;
        // Roll around the body centre, not the ground origin: without
        // this counter-offset the pet swings under the track once per
        // revolution instead of rolling in place beside the player.
        const spinCentre = 0.52 * 1.3 * 0.38 * pose.curl;
        pet.pivot.position.y += spinCentre * (1 - Math.cos(pet.spinAngle));
        pet.pivot.position.z -= spinCentre * Math.sin(pet.spinAngle);
        pet.root.rotation.y = pose.spinning ? 0 : -a * 0.6;
        pet.root.rotation.z = pose.spinning ? Math.sin(this.time * 9 + pose.phase) * 0.07 : Math.sin(a * 2) * 0.1;
        pet.root.scale.setScalar(0.38 * pose.curl);
        animatePuffle(pet, dt, this.time + i * 1.7, {
          rolling: pose.spinning,
          dashing: boost,
          moving: pose.spinning ? 0 : (p.speed || 0) * 0.75,
          airborne: !p.grounded,
        });
        // Each pet paints its own little ground ribbon in its own colour,
        // following the same painted-on-the-track style as the player.
        if (!this.petTrails) this.petTrails = [];
        if (!this.petTrails[i]) {
          this.petTrails[i] = new GroundTrail(this.scene, { maxPoints: 46, width: 0.3, spacing: 0.3 });
        }
        const petTrail = this.petTrails[i];
        petTrail.push(pet.pivot.position.x, this.world.groundHeight(p.s, p.lanePos), pet.pivot.position.z, p.grounded);
        petTrail.update({ colors: [pet.spinColor, 0xffffff], effect: 'ribbon' }, this.time);
      }
    }
    if (!this.puffle) return;
    const bob = this.state === 'title' ? Math.sin(this.time * 2.1) * 0.035 : 0;

    const rideLift = this.mode === 'water' ? 0.3 : 0;
    this.puffle.pivot.position.set(p.x, p.y + bob + rideLift + (this.rollLift || 0), p.z);
    // Face the menu camera while idle; turn down the track once the run starts.
    this.puffle.pivot.rotation.y =
      this.state === 'title' ? -p.faceYaw : Math.PI - p.faceYaw;

    const cartOn = this.mode === 'cart';
    this.cart.visible = cartOn;
    if (cartOn) {
      this.cart.position.set(p.x, p.y, p.z);
      this.cart.rotation.y = Math.PI - p.faceYaw;
      this.cart.rotation.z = this.cartLean * 0.06;
    }
    const raftOn = this.mode === 'water';
    this.raft.visible = raftOn;
    if (raftOn) {
      // The raft rides the pool: it dips and rises with the water line.
      this.raft.position.set(p.x, p.y + 0.06, p.z);
      this.raft.rotation.y = Math.PI - p.faceYaw;
    }
    const zipOn = (this.mode === 'zip' && !this.zipOff) || this.zipRide.active;
    this.zipBar.visible = zipOn;
    if (zipOn) {
      this.zipBar.position.set(p.x, p.y + 1.0, p.z);
      this.zipBar.rotation.y = Math.PI - p.faceYaw;
    }
    this.cartLean = THREE.MathUtils.damp(this.cartLean, 0, 9, dt);

    const activeRun = this.state === 'playing' || this.state === 'launching';
    const rollingLevel = activeRun && ROLL_LEVELS.has(this.world.biome.id);
    if (rollingLevel && !this.rollLevel) {
      this.ui.toast('ROLLING LEVEL · BURNING RUBBER', 'good');
      this.audio.play('jump', { rate: 0.55, gain: 0.6 });
    }
    this.rollLevel = rollingLevel;
    // Only the roll power tumbles the Puffle: rolling levels are fast, but the
    // body keeps its feet under it instead of cartwheeling the whole way.
    const moveRoll =
      this.move.state === 'roll'
      || this.move.state === 'rollJump'
      || this.move.state === 'spin';
    // A Sonic Rush roll is a spin ball too: the body tumbles and the glow shows.
    const rushRolling = p.slide > 0 && p.grounded && this.mode === 'run' && activeRun;
    const rolling = ((this.power.roll > 0 || moveRoll) && activeRun) || rushRolling;
    const running = this.state === 'playing' && p.grounded && p.slide <= 0;
    if (rolling && p.grounded && this.state === 'playing') {
      this.skidT -= dt;
      if (this.skidT <= 0) {
        this.skidT = 0.075;
        this.spawnSkid();
      }
    }
    this.updateSkids(dt);
    // The Club Penguin hop: the Puffle bounces on every stride, stretches at
    // the top of the bounce and squashes wide on landing.
    const hopPhase = running && !rolling ? Math.abs(Math.sin(this.time * 12)) : 0;
    const hop = running && !rolling ? hopPhase * 0.28 : 0;
    const hopSquash = running && !rolling ? (hopPhase - 0.5) * 0.16 : 0;
    animatePuffle(this.puffle, dt, this.time, {
      moving: running ? (p.speed || 0) * 0.75 : 0,
      airborne: activeRun && !p.grounded,
      rolling,
      dashing: this.move.state === 'dash' || this.dashModeT > 0 || this.power.dash > 0 || this.power.rainbowDash > 0,
      spinning: this.move.state === 'spin',
      bouncePhase: hopPhase,
      hop,
      squash: hopSquash,
      // The crest nods on the ground, but not while the fever spins the ball.
      crest: running && !this.fever.active ? 0.14 : 0,
    });

    const sliding = p.slide > 0;
    const targetLean = -this.steer * 0.09 + (sliding ? 0.25 : 0);
    this.lean = THREE.MathUtils.damp(this.lean, targetLean, 8, dt);
    // While rolling the Puffle tips into the corners and wobbles as it spins.
    let rollTip = rolling ? Math.sin(this.time * 7.5) * 0.09 + this.steer * 0.16 : 0;
    this.rollTip = THREE.MathUtils.damp(this.rollTip || 0, rollTip, 8, dt);
    this.puffle.root.rotation.z = this.lean + this.rollTip;

    // A small step bob only: a bigger tilt made the Puffle look slanted.
    const roll = running && this.mode === 'run' ? Math.sin(this.time * Math.min(20, p.speed * 1.4)) * 0.035 : 0;
    const targetTilt = this.power.glide > 0 ? -0.1 : p.grounded ? roll : -0.06;
    this.tilt = THREE.MathUtils.damp(this.tilt, targetTilt, 9, dt);
    const fullTurn = Math.PI * 2;
    if (rolling) {
      const rollRate = (this.realmSkill?.roll || 1);
      // A ground roll spins at the speed the deck passes under it, so the ball
      // grips the track instead of sliding along it like a walking body.
      const spinRate = rushRolling
        ? RUSH_ROLL.spin
        : this.move.state === 'roll'
        ? Math.max(MOVE_ROLL.spin, Math.min(44, (p.speed || 0) / 0.62))
        : this.move.state === 'rollJump'
          ? MOVE_ROLL_JUMP.spin
          : this.move.state === 'spin'
            ? MOVE_SPIN.spin
            : Math.min(14, (p.speed || 0) * 0.9);
      this.rollAngle = (this.rollAngle + dt * spinRate * rollRate) % fullTurn;
      this.rollTrailT -= dt;
      if (this.rollTrailT <= 0) {
        this.rollTrailT = 0.1;
        // Debris thrown up by the roll matches whatever this realm's ground is
        // made of: grass clippings, water spray, cocoa, dust or starlight.
        const groundMat = this.splatMaterialFor(null);
        const colors = SPLAT_MATERIALS[groundMat] || SPLAT_MATERIALS.rock;
        this.particles.burst(p.x, p.y + 0.16, p.z + 0.28, 5, {
          colors,
          speed: groundMat === 'water' ? 3.2 : 2.1,
          size: groundMat === 'water' ? 0.62 : 0.52,
          life: 0.5,
          gravity: groundMat === 'water' ? -2.2 : -0.6,
        });
        if (this.time - (this.digT || 0) > 0.42 && ['grass', 'leaves', 'snow', 'food'].includes(groundMat)) {
          // Soft ground: a little dig burst behind the ball.
          this.digT = this.time;
          this.particles.burst(p.x, p.y + 0.1, p.z + 0.5, 9, {
            colors,
            speed: 2.8,
            size: 0.72,
            life: 0.6,
            gravity: -2.4,
          });
        }
      }
    } else {
      const nearestRest = Math.round(this.rollAngle / fullTurn) * fullTurn;
      this.rollAngle = THREE.MathUtils.damp(this.rollAngle, nearestRest, 8, dt);
      if (Math.abs(this.rollAngle - nearestRest) < 0.01) this.rollAngle = 0;
    }
    this.puffle.root.rotation.x = this.tilt + this.rollAngle;
    // Holo Fever: the fluffy Puffle spins about its own middle, a fuzzy ball.
    if (this.fever.active && this.mode === 'run' && !sliding && !rolling) {
      this.feverSpin = ((this.feverSpin || 0) + dt * 11) % fullTurn;
      this.puffle.inner.rotation.x = this.feverSpin;
    } else {
      this.feverSpin = THREE.MathUtils.damp(this.feverSpin || 0, 0, 14, dt);
      this.puffle.inner.rotation.x = this.feverSpin;
      // Keep the leftover spin on the ball, not on the pivot, so the unwind
      // is smooth and the Puffle never flips upside down on landing.
      const rest = Math.round(this.feverSpin / (Math.PI * 2)) * Math.PI * 2;
      if (Math.abs(this.feverSpin - rest) > Math.PI) this.feverSpin = rest;
    }

    // A rolling body has to ride on top of the deck, not pivot through it:
    // lifting by r(1-cosθ) keeps the ball resting on the ground all the way round.
    const liftTarget = rolling ? 0.62 * (1 - Math.cos(this.rollAngle)) : 0;
    this.rollLift = THREE.MathUtils.damp(this.rollLift || 0, liftTarget, 14, dt);

    // The inner body carries the fever spin, so the walk turn goes on the root.
    // A turn is split: the pivot holds the track heading, the root the rest.
    const pivotYaw = this.state === 'title' ? -p.faceYaw : Math.PI - p.faceYaw;
    // The Puffle faces down the track, a little into the lane it moves toward.
    // Straight down the track: a turn no longer slants the body.
    const wantRootYaw = this.state === 'title' || !activeRun ? 0 : wrapPi(Math.PI - pivotYaw);
    this.yaw = THREE.MathUtils.damp(this.yaw, wantRootYaw, 10, dt);
    this.puffle.root.rotation.y = this.yaw;

    const slidingSquash = sliding && !rolling ? 0.62 : p.dive > 0 ? 0.72 : 1;
    this.squash = THREE.MathUtils.damp(this.squash, slidingSquash, 14, dt);
    const wide = 1 / Math.sqrt(this.squash);
    const size = this.power.giant > 0 ? 1.45 : 1;
    this.puffle.root.scale.set(wide * size, this.squash * size, wide * size);
    if (this.power.rainbowDash > 0 && this.state === 'playing') {
      this.rainbowT = (this.rainbowT || 0) - dt;
      if (this.rainbowT <= 0) {
        this.rainbowT = 0.09;
        this.particles.burst(p.x, p.y + 0.35, p.z + 0.45, 3, {
          colors: [0xff6fb0, 0xffd34a, 0x6fe0a8, 0x6fc8ff, 0xc6a8ff],
          speed: 1.2,
          size: 0.5,
          life: 0.45,
          gravity: 0.6,
        });
      }
    }

    // A run's own grace period is not a hit: no blink at the start.
    if (p.invuln > 0 && p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);

    // Sonic zoom: the Puffle turns yellow as the speed builds.
    const sonicOn = this.power.sonic > 0 && activeRun;
    const sonicK = sonicOn
      ? Math.min(1, (POWERUPS.sonic.duration - this.power.sonic) / 5)
      : 0;
    this.tintPuffle(sonicK);
    if (sonicOn) {
      this.sonicTrailT = (this.sonicTrailT || 0) - dt;
      if (this.sonicTrailT <= 0) {
        this.sonicTrailT = 0.05;
        this.particles.burst(p.x, p.y + 0.35, p.z + 0.5, 4, {
          colors: [0xffe23a, 0xfff6b0, 0xffffff],
          speed: 1.5,
          size: 0.6,
          life: 0.42,
          gravity: 0.4,
        });
      }
    }

    const auraPulse = 0.3 + Math.sin(this.time * 3) * 0.06 + (this.power.boost > 0 ? 0.2 : 0);
    const auraColor = sonicOn
      ? 0xffe23a
      : this.power.tidalFloat > 0
      ? 0x66dff0
      : this.power.roll > 0
        ? 0xa8ef78
        : this.power.pollenBurst > 0
          ? 0xa8ef78
          : this.power.candyBurst > 0
            ? 0xff8fc2
            : this.puffle.aura.userData.baseColor;
    this.puffle.aura.material.color.setHex(auraColor);
    this.puffle.aura.material.opacity = auraPulse + (this.power.tidalFloat > 0 || this.power.roll > 0 ? 0.2 : 0);
    this.puffle.aura.scale.setScalar(
      2.0 + Math.sin(this.time * 2.4) * 0.08 +
      (this.power.tidalFloat > 0 ? 0.25 : 0) +
      (this.power.roll > 0 ? 0.34 + Math.sin(this.time * 14) * 0.08 : 0)
    );
    // Sonic Rush roll: the lens pulls wide while the spin ball rolls.
    const rushOn = p.slide > 0 && p.grounded && this.state === 'playing';
    const fovTarget = (this.camBaseFov || this.camera.fov) + (rushOn ? 8 : 0);
    if (Math.abs(this.camera.fov - fovTarget) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, fovTarget, 8, dt);
      this.camera.updateProjectionMatrix();
    }

    const orbit = this.puffle.orbit;
    for (let i = 0; i < orbit.children.length; i++) {
      const a = this.time * 1.6 + (i / orbit.children.length) * Math.PI * 2;
      orbit.children[i].position.set(Math.cos(a) * 0.72, Math.sin(a * 2) * 0.1, Math.sin(a) * 0.72);
      orbit.children[i].rotation.set(0.4, -a, 0.2);
    }

    // Blink only when a hit really removes control. The start-of-run grace
    // used to make the Puffle flash on and off, which read as a broken model.
    const blink = p.invuln > 0 && p.hitFlash > 0 && this.state === 'playing';
    this.puffle.pivot.visible = !blink || Math.floor(this.time * 16) % 2 === 0;
    this.puffle.crystal.rotation.y += dt * 1.2;

    if (this.boardMesh) {
      this.boardMesh.visible = this.board.active;
      if (this.board.active) {
        this.boardMesh.position.y = 0.02 + Math.sin(this.time * 6) * 0.02;
        this.boardMesh.rotation.z = -this.steer * 0.04;
      }
    }

    // Rainbow speed trail: cycle the Puffle colour through the rainbow while
    // running, from the rolling runner snippet.
    const runningTrail = this.state === 'playing' && this.player.grounded && this.player.slide <= 0;
    if (runningTrail) {
      this.rainbowTrailT = (this.rainbowTrailT || 0) - dt;
      if (this.rainbowTrailT <= 0) {
        this.rainbowTrailT = 0.1;
        const colors = ['#ff0000', '#ff8800', '#ffff00', '#00ff00', '#00ffff', '#0000ff', '#ff00ff'];
        this.rainbowColorIndex = ((this.rainbowColorIndex || 0) + 1) % colors.length;
        const hex = colors[this.rainbowColorIndex];
        if (this.puffle?.root) {
          this.puffle.root.traverse((o) => {
            if (o.isMesh && o.material?.color) {
              if (!o.userData.rainbowBase) o.userData.rainbowBase = '#' + o.material.color.getHexString();
              o.material.color.set(hex);
            }
          });
        }
      }
    } else if (this.puffle?.root) {
      // Back to the Puffle's own colours when not running.
      this.puffle.root.traverse((o) => {
        if (o.isMesh && o.material?.color && o.userData.rainbowBase) {
          o.material.color.set(o.userData.rainbowBase);
        }
      });
    }
  }

  updateShadow() {
    if (!this.shadow) return;
    const p = this.player;
    const groundY = this.world.groundHeight(p.s);
    const air = Math.max(0, p.y - groundY);
    const k = THREE.MathUtils.clamp(1 - air / 5, 0.15, 1);
    this.shadow.position.set(p.x, groundY + 0.02, p.z);
    this.shadow.scale.setScalar(0.9 + k * 0.35);
    this.shadow.material.opacity = 0.22 * k;
    this.shadow.visible = this.state !== 'dead' || (this.deathReason !== 'fall' && this.deathReason !== 'hotchocolate');
  }

  snapCamera() {
    // The run lens stays the game's own lens, and a dash or roll only pulls
    // it a few degrees wider from there.
    this.camBaseFov = this.lensFov || this.camera.fov;
    this.camera.fov = this.camBaseFov;
    const t = this.cameraTargets();
    this.camPos.copy(t.pos);
    this.camLook.copy(t.look);
    this.camRoll = 0;
    this.prevLanePos = this.player.lanePos;
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  cameraTargets() {
    const p = this.player;
    const f = this.world.frameAt(p.s);
    const laneScale = laneCameraScale(this.world.laneCount || 3);
    const cameraHeightScale = 1 + (laneScale - 1) * 0.7;
    if (this.state === 'title') {
      const swing = Math.sin(this.time * 0.22) * 0.35;
      return {
        pos: new THREE.Vector3(
          p.x - f.fwd[0] * 6.2 * laneScale + f.right[0] * (0.65 + swing),
          3.1 + (cameraHeightScale - 1) * 1.1,
          p.z - f.fwd[1] * 6.2 * laneScale + f.right[1] * (0.65 + swing)
        ),
        look: new THREE.Vector3(p.x, 1.15, p.z),
      };
    }
    const zip = this.mode === 'zip' && !this.zipOff;
    // Portrait is the only layout, so pull back and lift the camera to keep the
    // whole causeway width framed in a tall view.
    const portrait = (this.camera.aspect || 1) < 1;
    // In a tall view the eye stays on the middle of the causeway, so the team
    // can run in view beside the runner in any lane.
    this.cameraShift = portrait ? 0 : p.lanePos;
    const back = (zip ? 7.6 : 6.6) * laneScale * (portrait ? 1.12 : 1);
    const up = (zip ? 3.0 : 2.9) * cameraHeightScale * (portrait ? 1.55 : 1);
    const ahead = portrait ? 13 : 14;
    // Keep the eye under a tunnel or cave-corner roof.
    const ceiling = this.world.ceilingHeight(p.s);
    const eyeBase = up + p.y * (zip ? 0.8 : 0.22);
    const eyeY = ceiling !== null ? Math.min(eyeBase, ceiling - 0.6) : eyeBase;
    return {
      pos: new THREE.Vector3(
        p.x - f.fwd[0] * back + f.right[0] * (portrait ? 0.16 : 0.35 + this.cameraShift * 0.4),
        eyeY,
        p.z - f.fwd[1] * back + f.right[1] * (portrait ? 0.16 : 0.35 + this.cameraShift * 0.4)
      ),
      look: new THREE.Vector3(
        p.x + f.fwd[0] * ahead,
        1.05 + p.y * (zip ? 0.45 : 0.3),
        p.z + f.fwd[1] * ahead
      ),
    };
  }

  updateCamera(dt) {
    const t = this.cameraTargets();
    const smooth = 1 - Math.exp(-dt * 5.5);
    this.camPos.lerp(t.pos, smooth);
    this.camLook.lerp(t.look, 1 - Math.exp(-dt * 7));
    this.camera.position.copy(this.camPos);

    // Entering a level, the eye arcs out to the side and lifts, so the realm's
    // trees and buildings come into view before the chase view settles back in.
    if (this.introSweep > 0) {
      this.introSweep = Math.max(0, this.introSweep - dt);
      const swept = Math.sin((1 - this.introSweep / 1.8) * Math.PI);
      if (swept > 0.001) {
        const f = this.world.frameAt(this.player.s);
        const side = swept * 3.6;
        this.camera.position.x += f.right[0] * side;
        this.camera.position.z += f.right[1] * side;
        this.camera.position.y += swept * 0.9;
        this.camera.lookAt(this.camLook);
      }
    }

    if (this.shake > 0.001) {
      const s = this.shake * this.shake * 0.55;
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s;
    }
    this.camera.lookAt(this.camLook);

    // A small roll into a lane change, so a steer feels like a lean.
    if (this.state === 'playing' || this.state === 'launching') {
      const p = this.player;
      const vx = dt > 0 ? (p.lanePos - (this.prevLanePos ?? p.lanePos)) / dt : 0;
      this.prevLanePos = p.lanePos;
      const rollTarget = THREE.MathUtils.clamp(-vx * 0.012, -0.07, 0.07);
      this.camRoll = THREE.MathUtils.damp(this.camRoll || 0, rollTarget, 6, dt);
      this.camera.rotateZ(this.camRoll + THREE.MathUtils.clamp(-this.lean * 0.05, -0.04, 0.04));
    }

    // Bounce Back: the camera swings across the trail and back, over and over,
    // so the whole map rocks left to right while the swing lasts.
    if (this.mapBounceT > 0) {
      this.mapBounceT = Math.max(0, this.mapBounceT - dt);
      this.mapBouncePhase += dt * 13;
      const fade = Math.min(1, this.mapBounceT / 0.45);
      const sway = Math.sin(this.mapBouncePhase) * 1.25 * fade;
      const frame = this.world.frameAt(this.player.s);
      const rx = frame?.right?.[0] || 0;
      const rz = frame?.right?.[1] || 0;
      this.camera.position.x += rx * sway;
      this.camera.position.z += rz * sway;
      this.camera.lookAt(this.camLook);
      this.camera.rotateZ(Math.sin(this.mapBouncePhase + Math.PI / 2) * 0.11 * fade);
    }
  }
}
