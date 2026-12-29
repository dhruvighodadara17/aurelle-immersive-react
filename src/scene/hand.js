import * as THREE from "three";
import { track } from "./journey";

/* The hand is a photograph (Burst, by Sarah Pflug): whole, down to the forearm,
   with its own shadow on the table. Here are the few things the 3D ring needs
   to know about it: where the ring finger runs and how thick it is, in the
   photo's own pixels. */
export const PHOTO = { w: 1400, h: 1962 };
/* Each nail: centre, half width, half length, tilt */
export const NAILS = [[360, 470, 27, 52, -0.07], [574, 243, 37, 67, -0.03], [743, 139, 36, 63, -0.03], [983, 212, 39, 64, 0.04], [1281, 752, 41, 84, 0.27]];
const SEAT = [612, 790];
export const toWorld = (x, y) => [(x - SEAT[0]) / 100, (SEAT[1] - y) / 100];
export const middleOf = ({ x = 0, y = 0, w, h }) => toWorld(x + w / 2, y + h / 2);

// The hand rests on its fingertips and wrist, highest at the knuckles (the shader has the same curve)
export const arch = (y) => 0.55 * Math.exp(-Math.pow((y + 0.6) / 4.5, 2));

// From open air beyond the nail (s = 0) to the seat (s = 1)
const line = new THREE.CatmullRomCurve3(
  [[572, -70], [572, 60], [573, 178], [577, 290], [586, 400], [594, 510], [603, 630], SEAT].map(([x, y]) => new THREE.Vector3(...toWorld(x, y), 0)),
);
const girth = track([[0, 0.55], [0.29, 0.55], [0.43, 0.6], [0.66, 0.66], [0.81, 0.745], [0.9, 0.755], [1, 0.75]]);

/* Seen from above: the finger lies flat and the stone faces the camera. */
const AWAY = 0.06, FACE = 1.36;
export const along = (s, point, axis, up) => {
  line.getPointAt(s, point);
  point.z = arch(point.y);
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
    const t = 0.17 + (i / (count - 1)) * 1.05, s = Math.min(1, t), r = along(s, p, a, u) * 0.89;
    p.addScaledVector(a, -(t - s) * 5.6);
    beads.setMatrixAt(i, m.makeScale(r, r, r).setPosition(p));
  }
  beads.renderOrder = -5;
  beads.frustumCulled = false;
  return beads;
}
