import * as THREE from 'three';
import { applyModelSkin, claimModel, clearModelSkin, dressModelEyes, keepModelLook, rememberModel, rightWayUp, skinHasPicture } from './model-skins.js';


/**
 * A small 3D view of a character model wearing a skin, drawn by the main
 * renderer into the shop card. It costs nothing while the card is off screen.
 */
/**
 * Map coordinates for a round Puffle, built from its shape: left to right by
 * the angle round the middle, and top to bottom by the height.
 */
function roundUvGeometry(geometry) {
  const pos = geometry.getAttribute('position');
  if (!pos) return geometry;
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const height = Math.max(1e-6, box.max.y - box.min.y);
  const midX = (box.max.x + box.min.x) / 2;
  const midZ = (box.max.z + box.min.z) / 2;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i) - midX;
    const y = pos.getY(i);
    const z = pos.getZ(i) - midZ;
    uv[i * 2] = Math.atan2(x, z) / (Math.PI * 2) + 0.5;
    uv[i * 2 + 1] = (y - box.min.y) / height;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

// Eyes, face parts and shadows keep their shape and map coordinates.
const isFacePart = (object) => {
  for (let o = object; o; o = o.parent) {
    if (o.userData && (o.userData.eyeRig || o.userData.faceRig || o.userData.eyeOverlay || o.userData.noSkin)) return true;
  }
  return false;
};

// Each view draws into its own canvas once, then hands copies to the cards.
const VIEW_W = 220;
const VIEW_H = 220;

export class ModelView {
  constructor(renderer, model) {
    this.renderer = renderer;
    this.model = model;
    this.canvas = document.createElement('canvas');
    // Views are shared between cards of the same model, so the owner is set
    // on each use (see show).
    this.canvas.width = VIEW_W * 2;
    this.canvas.height = VIEW_H * 2;
    this.canvas.className = 'model-preview';
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(26, 1, 0.01, 20);
    const key = new THREE.DirectionalLight(0xffffff, 3.4);
    key.position.set(1.5, 2.5, 2.5);
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0xffd9f2, 2.2);
    fill.position.set(-2, 1, 1);
    this.scene.add(fill);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xd0c0e0, 2.6));
    // Candy Rush character models keep their own textures, colours and face.
    this.keepLook = !!model.userData?.keepLook;
    this.root = model.clone(true);
    rememberModel(this.root);
    // Face the camera straight on, so the Puffle is not slanted on the card.
    this.root.rotation.y = 0;
    this.scene.add(this.root);
    const box = new THREE.Box3().setFromObject(this.root);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    this.root.position.sub(center);
    this.center = center;
    const radius = Math.max(size.x, size.y, size.z) || 1;
    // Head-on, so the Puffle's two ears sit at the top of the card.
    this.camera.position.set(0, radius * 0.05, radius * 2.1);
    this.camera.lookAt(0, 0, 0);
  }

  /**
   * Put the skin on the model and draw one frame.
   *
   * The view is shared by every card of the same model. When a card that is
   * still on the page already holds another skin, this draws a fresh copy,
   * so the first card keeps its own look.
   */
  show(skin, canvas = this.canvas) {
    claimModel(this.root, canvas);
    if (this.keepLook) {
      this.activeSkin = skin;
      this.root.visible = true;
      this.draw();
      return;
    }
    let root = this.root;
    // No skin before means the model is still at its own look.
    const worn = this.activeSkin || null;
    if (worn !== skin && (worn || skin) && canvas.isConnected) {
      root = this.model.clone(true);
      rememberModel(root);
      root.rotation.y = 0;
      root.position.sub(this.center);
      // The new copy steps aside until its skin is on, so no frame shows the
      // white model before the skin picture.
      root.visible = false;
      this.scene.remove(this.root);
      this.scene.add(root);
      this.root = root;
    }
    this.activeSkin = skin;
    if (skin) applyModelSkin(root, skin);
    else {
      clearModelSkin(root);
      keepModelLook(root);
    }
    // This copy has no map coordinates of its own. The round Puffle's own
    // coordinates are built from its shape, and the skin pictures are made for
    // them, so each card shows the fur right way up instead of the model's own
    // picture turned on its head.
    root.traverse((object) => {
      if (!object.isMesh || !object.geometry || isFacePart(object)) return;
      if (!object.geometry.userData.roundUv) {
        object.geometry.userData.roundUv = roundUvGeometry(object.geometry.clone());
      }
      object.geometry = object.geometry.userData.roundUv;
    });
    rightWayUp(root);
    // The skin's own eyes go over the model's, so each card shows them. A
    // coat that is already white gets white eyes, so no dot shows on it.
    const painted = !!skin && skinHasPicture(skin);
    dressModelEyes(root, skin, painted ? 0xffffff : 0xf6f4f1);
    root.visible = true;
    this.draw();
  }

  draw() {
    this.target ||= new THREE.WebGLRenderTarget(VIEW_W * 2, VIEW_H * 2, {
      samples: 4,
      colorSpace: THREE.SRGBColorSpace,
    });
    const target = this.target;
    const saveTarget = this.renderer.getRenderTarget();
    const saveClear = this.renderer.getClearColor(new THREE.Color());
    const saveAlpha = this.renderer.getClearAlpha();
    this.renderer.setRenderTarget(target);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    const pixels = new Uint8Array(VIEW_W * 2 * VIEW_H * 2 * 4);
    this.renderer.readRenderTargetPixels(target, 0, 0, VIEW_W * 2, VIEW_H * 2, pixels);
    this.renderer.setRenderTarget(saveTarget);
    this.renderer.setClearColor(saveClear, saveAlpha);
    // The picture is stored bottom-up; flip it into the card.
    const image = new ImageData(VIEW_W * 2, VIEW_H * 2);
    const rowBytes = VIEW_W * 2 * 4;
    for (let y = 0; y < VIEW_H * 2; y += 1) {
      const from = (VIEW_H * 2 - 1 - y) * rowBytes;
      image.data.set(pixels.subarray(from, from + rowBytes), y * rowBytes);
    }
    const ctx = this.canvas.getContext('2d');
    ctx.putImageData(image, 0, 0);
  }
}
