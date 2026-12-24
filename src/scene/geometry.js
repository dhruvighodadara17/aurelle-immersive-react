import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const rad = Math.PI / 180;

/* ---- Cut stones -----------------------------------------------------------
   Each stone is the intersection of its facet planes (xyz = outward normal,
   w = distance). The gem shader traces light against the same planes, so what
   you see refracted is the real cut. Widest radius about 1, table facing +Y.
   `edge(az)` gives the point of the outline that faces a direction. */
const GIRDLE = 0.02;
function cutPlanes({ edge, mains, table, crown, depth, lower = [0.25, 0.75] }) {
  const planes = [];
  const add = (x, y, z, w) => {
    if (!planes.some((p) => Math.abs(p.x - x) + Math.abs(p.y - y) + Math.abs(p.z - z) + Math.abs(p.w - w) < 1e-5)) planes.push(new THREE.Vector4(x, y, z, w));
  };
  const reach = (az) => { const [x, z] = edge(az); return x * Math.cos(az * rad) + z * Math.sin(az * rad); };
  // A facet facing `az`, tilted `a` from flat, touching the outline at the girdle.
  const facet = (az, a, up) => add(Math.sin(a) * Math.cos(az * rad), Math.cos(a) * up, Math.sin(a) * Math.sin(az * rad), Math.sin(a) * reach(az) + Math.cos(a) * GIRDLE);
  const crownAt = (az) => Math.atan(crown / ((1 - table) * reach(az)));
  const pavilionAt = (az) => Math.atan(depth / reach(az));
  const top = GIRDLE + crown;
  add(0, 1, 0, top);
  mains.forEach((az, i) => {
    const next = i + 1 < mains.length ? mains[i + 1] : mains[0] + 360, gap = next - az;
    facet(az, crownAt(az), 1);
    facet(az, pavilionAt(az), -1);
    for (const f of [0.25, 0.75]) facet(az + gap * f, crownAt(az + gap * f) + 6.5 * rad, 1);
    for (const f of lower) facet(az + gap * f, pavilionAt(az + gap * f) + 1.5 * rad, -1);
    // Star facet: leans off the line between two corners of the table
    const [x0, z0] = edge(az), [x1, z1] = edge(next), l = Math.hypot(x1 - x0, z1 - z0);
    const nx = (z1 - z0) / l, nz = (x0 - x1) / l, a = 21 * rad;
    add(Math.sin(a) * nx, Math.cos(a), Math.sin(a) * nz, Math.sin(a) * table * (nx * x0 + nz * z0) + Math.cos(a) * top);
  });
  return planes;
}

function cutStone(spec) {
  const facets = cutPlanes(spec);
  const planes = [...facets];
  for (let i = 0; i < 48; i++) {
    const a = i * 7.5, [x, z] = spec.edge(a), c = Math.cos(a * rad), s = Math.sin(a * rad);
    planes.push(new THREE.Vector4(c, 0, s, x * c + z * s));
  }
  const n = planes.map((p) => new THREE.Vector3(p.x, p.y, p.z));
  const faces = planes.map(() => []);
  const bc = new THREE.Vector3(), ca = new THREE.Vector3(), ab = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < planes.length; i++)
    for (let j = i + 1; j < planes.length; j++) {
      ab.crossVectors(n[i], n[j]);
      for (let k = j + 1; k < planes.length; k++) {
        const det = ab.dot(n[k]);
        if (Math.abs(det) < 1e-6) continue;
        bc.crossVectors(n[j], n[k]);
        ca.crossVectors(n[k], n[i]);
        v.set(0, 0, 0).addScaledVector(bc, planes[i].w).addScaledVector(ca, planes[j].w).addScaledVector(ab, planes[k].w).divideScalar(det);
        if (planes.some((p, m) => n[m].dot(v) > p.w + 1e-5)) continue;
        for (const m of [i, j, k])
          if (!faces[m].some((q) => q.distanceToSquared(v) < 1e-8)) faces[m].push(v.clone());
      }
    }
  const pos = [], nor = [];
  faces.forEach((pts, m) => {
    if (pts.length < 3) return;
    const c = pts.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(pts.length);
    const u = pts[0].clone().sub(c).normalize();
    const w = new THREE.Vector3().crossVectors(n[m], u);
    const ang = (p) => Math.atan2(p.clone().sub(c).dot(w), p.clone().sub(c).dot(u));
    pts.sort((a, b) => ang(a) - ang(b));
    for (let i = 1; i < pts.length - 1; i++)
      for (const p of [pts[0], pts[i], pts[i + 1]]) {
        pos.push(p.x, p.y, p.z);
        nor.push(n[m].x, n[m].y, n[m].z);
      }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return { ...spec, planes: facets, geo };
}
const eighths = Array.from({ length: 8 }, (_, i) => i * 45);
export const round = cutStone({ mains: eighths, table: 0.57, crown: 0.43 * Math.tan(34.5 * rad), depth: Math.tan(40.8 * rad),
  edge: (az) => [Math.cos(az * rad), Math.sin(az * rad)] });
export const brilliant = round.geo;

// Teardrop, point towards -Z, centred under its widest part
const drop = Array.from({ length: 721 }, (_, i) => {
  const t = (i / 720) * Math.PI * 2;
  return [Math.sin(t) * Math.abs(Math.sin(t / 2)), -1.15 * Math.cos(t) - 0.38];
});
export const pear = cutStone({ mains: [-90, -34, -4, 40, 90, 140, 184, 214], table: 0.58, crown: 0.25, depth: 0.68, lower: [0.2, 0.5, 0.8],
  edge: (az) => {
    const c = Math.cos(az * rad), s = Math.sin(az * rad);
    return drop.reduce((best, p) => (p[0] * c + p[1] * s > best[0] * c + best[1] * s ? p : best));
  } });

/* ---- Settings ------------------------------------------------------------ */
const curve = (points, closed = false) => new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q)), closed);

/* A wire that follows a stone's outline: scaled in by k, or pushed out by `grow`, at height y */
export const outline = (cut, { k = 1, grow = 0, y, wire, sides = 10 }) =>
  new THREE.TubeGeometry(curve(outlinePoints(cut, 48, grow).map(([x, z]) => [x * k, y, z * k]), true), 140, wire, sides, true);

/* `count` evenly spaced points around a stone, `grow` outside its edge */
export function outlinePoints(cut, count, grow = 0) {
  const path = Array.from({ length: 361 }, (_, i) => {
    const [x, z] = cut.edge(i), a = i * rad;
    return [x + Math.cos(a) * grow, z + Math.sin(a) * grow];
  });
  const run = [0];
  for (let i = 1; i < path.length; i++) run.push(run[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  return Array.from({ length: count }, (_, n) => {
    const at = (n / count) * run[360];
    let i = 1;
    while (run[i] < at) i++;
    const f = (at - run[i - 1]) / (run[i] - run[i - 1] || 1);
    return [0, 1].map((q) => path[i - 1][q] + (path[i][q] - path[i - 1][q]) * f);
  });
}

/* One claw, a single piece of metal: up from under the stone, round its edge,
   then lying on the crown with its underside pressed into the facet. */
export function claw(cut, az, { base, wire, reach = 0.24, steps = 48, sides = 16 }) {
  const [x, z] = cut.edge(az), l = Math.hypot(x, z), ux = x / l, uz = z / l;
  const at = (r, y) => [ux * r, y, uz * r];
  const crownY = (f) => GIRDLE + (cut.crown * (1 - f)) / (1 - cut.table);
  const path = curve([
    at(l * 0.1, base), at(l * 0.56, base * 0.56), at(l * 0.9, base * 0.24), at(l + wire * 0.42, -wire * 0.5), at(l + wire * 0.3, wire * 0.75),
    at(l * (1 - reach * 0.45), crownY(1 - reach * 0.45) + wire * 0.42), at(l * (1 - reach), crownY(1 - reach) + wire * 0.12),
  ]);
  const geo = new THREE.TubeGeometry(path, steps, 1, sides);
  const pos = geo.attributes.position, nor = geo.attributes.normal, tip = 1 - (wire * 1.3) / path.getLength();
  const p = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const row = Math.floor(i / (sides + 1));
    // Rows bunch up at the end so the tip rounds off smoothly
    const u = row / steps, s = Math.max(0, Math.min(1, (u - tip) / (1 - tip))), round = Math.sqrt(1 - s * s);
    const r = wire * (0.82 + 0.18 * Math.sin(Math.PI * Math.min(1, u * 1.25))) * (1 - 0.22 * Math.max(0, (u - 0.75) / 0.25)) * round;
    n.fromBufferAttribute(nor, i);
    p.fromBufferAttribute(pos, i).addScaledVector(n, r - 1);
    pos.setXYZ(i, p.x, p.y, p.z);
    n.multiplyScalar(round).addScaledVector(path.getTangentAt(u), s).normalize();
    nor.setXYZ(i, n.x, n.y, n.z);
  }
  return geo;
}

/* Basket and four claws for a small round stone of radius 1. */
export const setting = (() => {
  const cup = new THREE.CylinderGeometry(0.93, 0.55, 0.6, 32, 1, true).translate(0, -0.42, 0);
  const rim = new THREE.TorusGeometry(0.95, 0.06, 10, 40).rotateX(Math.PI / 2).translate(0, -0.12, 0);
  return mergeGeometries([cup, rim, ...[45, 135, 225, 315].map((az) => claw(round, az, { base: -0.72, wire: 0.13, reach: 0.26, steps: 26, sides: 10 }))]);
})();

export const link = new THREE.TorusGeometry(1, 0.26, 10, 24).scale(1.25, 0.85, 1);

/* A ring of metal swept around Z. section(theta) -> { w, h, lift, ridge }.
   Lower `soft` gives squarer edges. */
export function sweep({ radius, arc = Math.PI * 2, section, steps = 260, sides = 48, soft = 0.8 }) {
  const closed = arc >= Math.PI * 2 - 1e-6;
  const pos = [], idx = [];
  const rows = closed ? steps : steps + 1;
  for (let i = 0; i < rows; i++) {
    const th = Math.PI / 2 + (i / steps - 0.5) * arc + (closed ? 0 : Math.PI);
    const { w, h, lift = 0, ridge = 0, at = 0 } = section(i / steps, th);
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      const x = Math.sign(c) * Math.pow(Math.abs(c), soft) * w;
      let y = Math.sign(s) * Math.pow(Math.abs(s), soft) * h;
      if (s > 0) y += ridge * Math.exp(-Math.pow((x - at) / 0.09, 2)) * s;
      const r = radius + lift + y;
      pos.push(Math.cos(th) * r, Math.sin(th) * r, x);
    }
  }
  for (let i = 0; i < (closed ? rows : rows - 1); i++)
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j, b = i * sides + ((j + 1) % sides);
      const c = ((i + 1) % rows) * sides + j, d = ((i + 1) % rows) * sides + ((j + 1) % sides);
      idx.push(a, b, c, b, d, c);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
