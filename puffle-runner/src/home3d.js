import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/**
 * A small 3D room for a couple of Puffles, drawn into the Habitat panel. The
 * room can be turned with a drag, and the Puffles sit and bob in it. Only one
 * room is live at a time: mounting a new one takes the old one down.
 */

const WALLS = ['#fbe3f0', '#dff3ff', '#e6ffe3', '#fff3d6', '#efe3ff', '#ffe0d6'];
const FLOOR = '#f4c2dc';
const RUG = '#ffd6ea';

let current = null;

export function unmountHome() {
  if (!current) return;
  cancelAnimationFrame(current.frame);
  current.controls.dispose();
  current.renderer.dispose();
  current.renderer.forceContextLoss?.();
  current.canvas.remove();
  current = null;
}

/** Stand a model on the floor and scale it to a fixed height. */
function fitOnFloor(model, height = 1.3) {
  const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
  const longest = Math.max(size.x, size.y, size.z) || 1;
  model.scale.multiplyScalar(height / longest);
  const box = new THREE.Box3().setFromObject(model);
  const centre = box.getCenter(new THREE.Vector3());
  model.position.x -= centre.x;
  model.position.z -= centre.z;
  model.position.y -= box.min.y;
  return model;
}

export function mountHome(container, { puffles = [], modelFor, level = 0 } = {}) {
  unmountHome();
  if (!container || !modelFor) return;

  const width = Math.max(260, Math.min(container.clientWidth || 360, 520));
  const height = 280;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.className = 'home-canvas';
  container.replaceChildren(canvas);

  const scene = new THREE.Scene();
  const wall = new THREE.Color(WALLS[Math.min(level, WALLS.length - 1)]);
  scene.background = wall;

  // Floor, rug and back wall with a window.
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3.2, 48), new THREE.MeshStandardMaterial({ color: FLOOR, emissive: FLOOR, emissiveIntensity: 0.15, roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.5, 40), new THREE.MeshStandardMaterial({ color: RUG, roughness: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.y = 0.01;
  scene.add(rug);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.2), new THREE.MeshStandardMaterial({ color: wall, emissive: wall, emissiveIntensity: 0.35, roughness: 1 }));
  back.position.set(0, 1.6, -2.2);
  scene.add(back);
  const window_ = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.9), new THREE.MeshStandardMaterial({ color: '#bfe8ff', emissive: '#9fdcff', emissiveIntensity: 0.6 }));
  window_.position.set(-1.8, 2.0, -2.19);
  scene.add(window_);

  scene.add(new THREE.AmbientLight(0xffffff, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(3, 6, 5);
  scene.add(sun);

  // The couple, standing side by side on the rug.
  const bobbing = [];
  puffles.slice(0, 2).forEach((species, index) => {
    const model = modelFor(species);
    if (!model) return;
    const copy = fitOnFloor(model.clone(true));
    const group = new THREE.Group();
    group.add(copy);
    group.position.set(index === 0 ? -0.75 : 0.75, 0, 0.2);
    group.rotation.y = index === 0 ? 0.35 : -0.35;
    scene.add(group);
    bobbing.push({ group, phase: index * 1.7 });
  });

  const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 50);
  camera.position.set(0, 2.2, 6.2);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0.9, 0);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 4;
  controls.maxDistance = 9;
  controls.maxPolarAngle = Math.PI * 0.55;
  controls.update();

  const state = { renderer, canvas, controls, frame: 0 };
  current = state;
  const clock = new THREE.Clock();

  const tick = () => {
    // Take the room down when its panel has been left.
    if (!canvas.isConnected) {
      unmountHome();
      return;
    }
    const t = clock.getElapsedTime();
    for (const { group, phase } of bobbing) group.position.y = Math.sin(t * 2 + phase) * 0.04;
    controls.update();
    renderer.render(scene, camera);
    state.frame = requestAnimationFrame(tick);
  };
  tick();
}
