import * as THREE from "three";
import { track } from "./journey";

/* The hand is one frame of real footage (Mixkit 5206), cut out and cleaned.
   Here are the few things the 3D ring needs to know about it: where the ring
   finger runs and how thick it is, in the photo's own pixels. */
export const PHOTO = { w: 1480, h: 1080 };
export const FRONT = { x: 0, y: 260, w: 660, h: 700 }; // the little finger, which overlaps the ring
const SEAT = [518, 350];
export const toWorld = (x, y) => [(x - SEAT[0]) / 100, (SEAT[1] - y) / 100];
export const middleOf = ({ x = 0, y = 0, w, h }) => toWorld(x + w / 2, y + h / 2);

// From open air beyond the nail (s = 0) to the seat (s = 1)
const line = new THREE.CatmullRomCurve3(
  [[-70, 330], [20, 292], [110, 266], [215, 262], [320, 272], [420, 300], SEAT].map(([x, y]) => new THREE.Vector3(...toWorld(x, y), 0)),
);
const girth = track([[0, 0.5], [0.24, 0.5], [0.45, 0.6], [0.72, 0.76], [0.86, 0.79], [1, 0.8]]);

/* The finger tips away from the camera and the stone faces up and outwards. */
const AWAY = 0.2, FACE = 0.66;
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
    const t = 0.17 + (i / (count - 1)) * 1.05, s = Math.min(1, t), r = along(s, p, a, u) * 0.95;
    p.addScaledVector(a, -(t - s) * 5.6);
    beads.setMatrixAt(i, m.makeScale(r, r, r).setPosition(p));
  }
  beads.renderOrder = -5;
  beads.frustumCulled = false;
  return beads;
}
