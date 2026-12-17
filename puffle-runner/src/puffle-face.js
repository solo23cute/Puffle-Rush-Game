import * as THREE from 'three';

/**
 * The face of the Puffles: small, simple parts that join the fur coat of the
 * round Puffle. They are kept apart from puffle.js so the fur of the model file
 * can use them too.
 *
 * A `surface` may set the size and the place of the face for a big head:
 * `eyeSize`, `faceY`, `faceSpread` and `faceOut`. Without them the face fits
 * the round Puffle of the game.
 */

const BODY_R = 0.52;
const BODY_Y = 0.56;

/**
 * Two big shiny eyes with a coloured iris, a dark pupil, two glints and a soft
 * lid that blinks; a small nose; and a small smile.
 *
 * `eyes` takes one group per eye. A group with a lid tips the lid down on a
 * blink; a group with no lid shrinks instead.
 */
export function faceModel(species, parent, surface, eyes) {
  const eyeR = surface.eyeSize || BODY_R * 0.23;
  const middleY = surface.faceY || BODY_Y + BODY_R * 0.12;
  const spread = surface.faceSpread || BODY_R * 0.34;
  const out = surface.faceOut || eyeR * 0.1;
  const eyeColour = new THREE.Color(species.iris);
  for (const side of [-1, 1]) {
    const x = side * spread;
    const y = middleY;
    const z = surface.frontZ(x, y - middleY) + out;
    const g = new THREE.Group();
    // Eyes are part of the character rig, not the coat: skins must skip them.
    g.userData.eyeRig = true;
    g.position.set(x, y, z);
    parent.add(g);
    // A dark, slightly larger rim keeps the iris readable on every coat:
    // pale fur, near-black dyes, metallic skins and high-contrast patterns.
    const eyeRim = new THREE.Mesh(
      new THREE.SphereGeometry(eyeR * 1.12, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0x35213d })
    );
    eyeRim.scale.set(1, 1.06, 0.8);
    eyeRim.position.z = -eyeR * 0.12;
    g.add(eyeRim);
    const eyeBall = new THREE.Mesh(
      new THREE.SphereGeometry(eyeR, 20, 16),
      new THREE.MeshStandardMaterial({ color: eyeColour, roughness: 0.18, metalness: 0.05 })
    );
    eyeBall.scale.set(1, 1.06, 0.8);
    g.add(eyeBall);
    const pupil = new THREE.Mesh(
      new THREE.SphereGeometry(eyeR * 0.62, 16, 14),
      new THREE.MeshStandardMaterial({ color: surface.pupilColour ?? 0x14101e, roughness: 0.1 })
    );
    pupil.position.z = eyeR * 0.5;
    pupil.scale.set(1, 1.05, 0.6);
    g.add(pupil);
    const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const glint = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 0.22, 10, 8), white);
    glint.position.set(-eyeR * 0.3, eyeR * 0.34, eyeR * 0.62);
    g.add(glint);
    const glint2 = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 0.11, 8, 6), white);
    glint2.position.set(eyeR * 0.32, -eyeR * 0.3, eyeR * 0.62);
    g.add(glint2);
    // The soft lid: a cap of the coat colour over the top of the eye. It comes
    // down every few seconds for a blink.
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, eyeR * 0.05, 0);
    g.add(lidPivot);
    const lid = new THREE.Mesh(
      new THREE.SphereGeometry(eyeR * 1.02, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.28),
      new THREE.MeshStandardMaterial({
        color: surface.lidColour || species.body[1],
        map: surface.lidMap || null,
        roughness: 0.95,
      })
    );
    lid.position.y = 0;
    lidPivot.add(lid);
    lid.scale.set(1, 1, 0.82);
    eyes.push(lidPivot);
  }
  // Small nose and a small smile.
  const noseY = middleY - eyeR * 0.62;
  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(eyeR * 0.28, 12, 10),
    new THREE.MeshStandardMaterial({ color: surface.markColour || species.body[1], roughness: 0.55 })
  );
  nose.position.set(0, noseY, surface.frontZ(0, noseY - middleY) + eyeR * 0.12);
  nose.scale.set(1.25, 0.9, 0.8);
  nose.userData.faceRig = true;
  parent.add(nose);
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(eyeR * 0.42, eyeR * 0.09, 6, 16, Math.PI),
    new THREE.MeshBasicMaterial({ color: surface.markColour || 0x4a2030 })
  );
  smile.position.set(0, noseY - eyeR * 0.5, surface.frontZ(0, noseY - eyeR * 0.5 - middleY) + eyeR * 0.17);
  smile.rotation.z = Math.PI;
  smile.userData.faceRig = true;
  parent.add(smile);
}
