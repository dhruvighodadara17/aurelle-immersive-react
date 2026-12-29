import * as THREE from "three";
import { track } from "./journey";

/* The hand is a photograph (Burst, by Sarah Pflug), cut out with its own shadow
   and with the rings it wore removed. Here are the few things the 3D ring needs
   to know about it: where the ring finger runs and how thick it is. Measured on
   a 1600 wide copy; the file itself is sharper. */
export const PHOTO = { w: 1600, h: 900 };
const SEAT = [592, 387];
export const toWorld = (x, y) => [(x - SEAT[0]) / 100, (SEAT[1] - y) / 100];
export const middleOf = ({ x = 0, y = 0, w, h }) => toWorld(x + w / 2, y + h / 2);

// From open air beyond the nail (s = 0) to the seat (s = 1)
const line = new THREE.CatmullRomCurve3(
  [[-25, 362], [50, 371], [130, 380], [210, 387], [300, 391], [400, 390], [500, 387], SEAT].map(([x, y]) => new THREE.Vector3(...toWorld(x, y), 0)),
);
const girth = track([[0, 0.6], [0.3, 0.6], [0.5, 0.64], [0.78, 0.69], [0.87, 0.67], [1, 0.66]]);

/* The finger tips away from the camera and the stone faces up and outwards. */
const AWAY = 0.27, FACE = 1.05;
export const along = (s, point, axis, up) => {
  line.getPointAt(s, point);
  line.getTangentAt(s, axis).negate();
  up.set(axis.y, -axis.x, 0).multiplyScalar(Math.cos(FACE)).setZ(Math.sin(FACE));
  axis.multiplyScalar(Math.cos(AWAY)).setZ(-Math.sin(AWAY));
  up.addScaledVector(axis, -up.dot(axis)).normalize();
  return girth(s);
};

/* Unseen beads along the finger: they hide the half of the ring behind it. */
export function buildFinger(count = 60) {
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshBasicMaterial({ colorWrite: false }), count);
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), a = new THREE.Vector3(), u = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const t = 0.18 + (i / (count - 1)) * 1.04, s = Math.min(1, t), r = along(s, p, a, u) * 0.95;
    p.addScaledVector(a, -(t - s) * 6.2);
    beads.setMatrixAt(i, m.makeScale(r, r, r).setPosition(p));
  }
  beads.renderOrder = -5;
  beads.frustumCulled = false;
  return beads;
}
