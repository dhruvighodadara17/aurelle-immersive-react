import React, { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { brilliant, claw, link, outline, outlinePoints, pear, round, setting, sweep } from "./geometry";
import { useStudio } from "./studio";
import { carats } from "../data";

const UP = new THREE.Vector3(0, 1, 0);
const FRONT = [0, 0, 1];

/* ---- Glints: small four-point flares that catch as the view turns -------- */
const glintMaterial = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { time: { value: 0 }, px: { value: 900 } },
  vertexShader: /* glsl */ `
    attribute float seed; attribute float size; uniform float time; uniform float px; varying float vOn;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.0);
      vec3 v = normalize(cameraPosition - w.xyz);
      float turn = dot(v, normalize(vec3(sin(seed * 9.1), cos(seed * 5.3), sin(seed * 3.7)))) * 26.0;
      vOn = pow(max(0.0, sin(turn + time * 0.7 + seed * 6.28)), 14.0);
      vec4 mv = viewMatrix * w;
      gl_Position = projectionMatrix * mv;
      gl_PointSize = min(size * px / max(0.4, -mv.z) * vOn, 170.0);
    }`,
  fragmentShader: /* glsl */ `
    varying float vOn;
    void main() {
      vec2 p = abs(gl_PointCoord - 0.5) * 2.0;
      float star = 0.012 / (p.x * p.y * 5.0 + 0.012) * pow(max(0.0, 1.0 - max(p.x, p.y)), 2.0);
      float core = exp(-dot(p, p) * 26.0);
      float a = (star * 0.8 + core) * vOn;
      gl_FragColor = vec4(vec3(1.0, 0.97, 0.94) * a, a);
    }`,
});
export function Glints({ points, size = 0.3 }) {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(points.flat(), 3));
    g.setAttribute("seed", new THREE.Float32BufferAttribute(points.map((_, i) => (i * 0.618) % 1), 1));
    g.setAttribute("size", new THREE.Float32BufferAttribute(points.map((_, i) => size * (0.6 + ((i * 0.37) % 1) * 0.7)), 1));
    return g;
  }, [points, size]);
  useFrame(({ clock, gl }) => {
    glintMaterial.uniforms.time.value = clock.elapsedTime;
    glintMaterial.uniforms.px.value = gl.domElement.height;
  });
  return <points geometry={geo} material={glintMaterial} dispose={null} />;
}

/* ---- Claw-set brilliants. items: { p, r, n } -----------------------------
   With `burst`, stones lift off along their normals and their settings follow. */
function Stones({ items, metal, stone = "Diamond", fine = true, flare = 3.2, burst }) {
  const studio = useStudio();
  const gems = useRef(), cups = useRef(), glints = useRef(), last = useRef(0);
  const place = (b) => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), n = new THREE.Vector3(), p = new THREE.Vector3(), s = new THREE.Vector3();
    items.forEach((it, i) => {
      q.setFromUnitVectors(UP, n.set(...(it.n || FRONT)).normalize());
      m.compose(p.set(...it.p).addScaledVector(n, b * 0.4), q, s.setScalar(it.r));
      gems.current.setMatrixAt(i, m);
      m.setPosition(p.addScaledVector(n, b * -0.2));
      cups.current.setMatrixAt(i, m);
    });
    for (const r of [gems, cups]) {
      r.current.instanceMatrix.needsUpdate = true;
      r.current.computeBoundingSphere();
    }
    glints.current.visible = b < 0.02;
    last.current = b;
  };
  useLayoutEffect(() => place(burst?.current ?? 0), [items]);
  useFrame(() => {
    const b = burst?.current ?? 0;
    if (Math.abs(b - last.current) > 0.0005 || (b === 0 && last.current !== 0)) place(b);
  });
  const points = useMemo(() => items.map(({ p, r, n = FRONT }) => {
    const l = Math.hypot(...n);
    return p.map((v, i) => v + (n[i] / l) * r * 0.35);
  }), [items]);
  return (
    <group dispose={null}>
      <instancedMesh ref={gems} args={[brilliant, undefined, items.length]} material={studio.gem(stone, fine)} />
      <instancedMesh ref={cups} args={[setting, undefined, items.length]} material={studio.metal(metal)} />
      <group ref={glints}><Glints points={points} size={items[0].r * flare} /></group>
    </group>
  );
}

/* ---- Soleil solitaire -----------------------------------------------------
   A round brilliant in four slim claws, a smaller one close at each side, and
   one slim band lined with small diamonds. `burst.current` 0..1 takes it apart. */
const BORE = 0.775, THICK = 0.092;
// Depth of the band, `a` radians from the top: it swells to carry the side stones
const depthAt = (a) => THICK * (0.9 + 0.1 * Math.cos(a)) + 0.068 * Math.exp(-(((Math.abs(a) - 0.5) / 0.34) ** 2));
const solitaireBand = sweep({
  radius: BORE, soft: 0.62,
  section: (_, th) => {
    const a = Math.atan2(Math.cos(th), Math.sin(th)), h = depthAt(a) / 2;
    return { w: 0.066 + 0.01 * Math.cos(a), h, lift: h };
  },
});
const bandStones = [1, -1].flatMap((side) => Array.from({ length: 11 }, (_, i) => {
  const a = 0.66 + i * 0.106, r = BORE + depthAt(a) + 0.006, slope = (depthAt(a + 0.01) - depthAt(a - 0.01)) / 0.02 / r;
  const lean = a - Math.atan(slope);
  return { p: [Math.sin(a) * side * r, Math.cos(a) * r, 0], r: 0.045, n: [Math.sin(lean) * side, Math.cos(lean), 0] };
}));

// Heads are built around stones of radius 1, then scaled with them.
const head = (base, wire, reach) => mergeGeometries([
  ...[45, 135, 225, 315].map((az) => claw(round, az, { base, wire, reach })),
  outline(round, { k: 0.7, y: -0.36, wire: 0.04 }),
]);
const centreHead = head(-0.98, 0.074, 0.2), sideHead = head(-1.9, 0.11, 0.24);
/* The side stones touch the centre one, tucked just below its edge and leaning with the band. */
function solitaireLayout(r) {
  const girdle = BORE + THICK + r * 0.8, s = r * 0.42;
  return { girdle, pair: [1, -1].map((side) => ({
    side, at: { scale: s, position: [side * (r + s) * 0.925, girdle - r * 0.3, 0], rotation: [0, 0, -side * 0.27] },
  })) };
}
export function Solitaire({ metal = "Yellow", stone = "Diamond", carat = "1.5 ct", burst }) {
  const studio = useStudio(), r = carats[carat].r;
  const { girdle, pair } = useMemo(() => solitaireLayout(r), [r]);
  const glints = useMemo(() => [[0.5, 0.3], [-0.45, 0.4], [0.05, -0.6], [-0.3, -0.35]].map(([x, z]) => [x * r, girdle + r * 0.3, z * r]), [r, girdle]);
  const crown = useRef(), heads = useRef(), sides = useRef();
  useFrame(() => {
    const b = burst?.current ?? 0;
    crown.current.position.y = b * 1.2;
    heads.current.position.y = b * 0.42;
    sides.current.children.forEach((g, i) => g.position.set(b * 0.3 * pair[i].side, b * 0.78, 0));
  });
  const gold = studio.metal(metal);
  return (
    <group dispose={null}>
      <mesh geometry={solitaireBand} material={gold} />
      <Stones items={bandStones} metal={metal} burst={burst} />
      <group ref={heads}>
        <mesh geometry={centreHead} material={gold} position={[0, girdle, 0]} scale={r} />
        {pair.map(({ side, at }) => <mesh key={side} geometry={sideHead} material={gold} {...at} />)}
      </group>
      <group ref={sides}>
        {pair.map(({ side, at }) => <group key={side}><mesh geometry={round.geo} material={studio.gem("Diamond", false)} {...at} /></group>)}
      </group>
      <group ref={crown}>
        <mesh geometry={round.geo} material={studio.gem(stone, false)} position={[0, girdle, 0]} scale={r} />
        <Glints points={glints} size={0.42} />
      </group>
    </group>
  );
}

/* ---- Trine layered ring ---------------------------------------------------
   Three slim diamond rows that part around the finger and meet beneath one
   round stone. The middle row is in a second colour of gold. */
const ROW = 0.046;
const rowAt = (i, a) => i * (0.078 + 0.1 * Math.sin(a) ** 2);
const layerBands = [-1, 0, 1].map((i) => new THREE.TubeGeometry(
  new THREE.CatmullRomCurve3(Array.from({ length: 72 }, (_, k) => {
    const a = (k / 72) * Math.PI * 2;
    return new THREE.Vector3(Math.sin(a) * (BORE + ROW), Math.cos(a) * (BORE + ROW), rowAt(i, a));
  }), true), 200, ROW, 16, true));
const layerStones = [-1, 0, 1].map((i) => [1, -1].flatMap((side) => Array.from({ length: 16 }, (_, k) => {
  const a = 0.31 + k * 0.098, r = BORE + ROW * 2 - 0.004;
  return { p: [Math.sin(a) * side * r, Math.cos(a) * r, rowAt(i, a)], r: 0.041, n: [Math.sin(a) * side, Math.cos(a), 0] };
})));
export function Layers({ metal = "White", stone = "Diamond", carat = "1.5 ct" }) {
  const studio = useStudio(), r = carats[carat].r * 0.94, y = BORE + THICK + r * 0.78;
  const second = metal === "Rose" ? "White" : "Rose";
  const glints = useMemo(() => [[0.5, 0.3], [-0.45, 0.4], [0.05, -0.6]].map(([x, z]) => [x * r, y + r * 0.3, z * r]), [r, y]);
  return (
    <group dispose={null}>
      {layerBands.map((geo, i) => <mesh key={i} geometry={geo} material={studio.metal(i === 1 ? second : metal)} />)}
      {layerStones.map((items, i) => <Stones key={i} items={items} metal={i === 1 ? second : metal} flare={2.4} />)}
      <group position={[0, y, 0]} scale={r}>
        <mesh geometry={centreHead} material={studio.metal(metal)} />
        <mesh geometry={round.geo} material={studio.gem(stone, false)} />
      </group>
      <Glints points={glints} size={0.4} />
    </group>
  );
}

/* ---- Lumière pendant ------------------------------------------------------
   `gather.current` 0..1 draws loose links into a finished chain. */
const chainPoints = (() => {
  const side = (s) => new THREE.CatmullRomCurve3([
    [0, 0.62, 0], [s * 0.34, 1.02, -0.03], [s * 0.86, 1.86, -0.2], [s * 1.22, 2.75, -0.6], [s * 1.35, 3.7, -1.2],
  ].map((p) => new THREE.Vector3(...p)));
  const out = [];
  for (const s of [-1, 1]) {
    const c = side(s), n = Math.floor(c.getLength() / 0.07);
    for (let i = 0; i <= n; i++) {
      const u = i / n, dir = c.getTangentAt(u);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
      q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (i % 2) * (Math.PI / 2) + 0.5));
      const k = out.length;
      out.push({ p: c.getPointAt(u), q, u,
        from: new THREE.Vector3(Math.sin(k * 12.9) * 2.6, Math.cos(k * 7.3) * 2 + 0.6, Math.sin(k * 4.1) * 1.8) });
    }
  }
  return out;
})();
const bail = [{ p: [0, 0.45, 0.04], r: 0.09 }];
// A pear-cut diamond, point up, inside a halo of small brilliants
const PEAR = 0.42, HALO = 0.043, pearGrow = (HALO + 0.012) / PEAR;
const haloStones = outlinePoints(pear, 32, pearGrow).map(([x, z]) => ({ p: [x * PEAR, -z * PEAR, -0.012], r: HALO }));
const pearHead = mergeGeometries([
  ...[-90, 5, 58, 122, 175].map((az) => claw(pear, az, { base: -0.66, wire: 0.062, reach: 0.17 })),
  outline(pear, { k: 0.8, y: -0.2, wire: 0.04 }),
  outline(pear, { grow: pearGrow, y: -0.13, wire: 0.075 }),
]);
const pearGlints = [[0.1, 0.32], [-0.14, 0.02], [0.17, -0.12], [-0.05, -0.2]].map(([x, y]) => [x, y, 0.12]);
export function Pendant({ metal = "Rose", stone = "Diamond", gather }) {
  const studio = useStudio();
  const chain = useRef();
  const last = useRef(-1);
  useFrame(() => {
    const g = gather?.current ?? 1;
    if (Math.abs(g - last.current) < 0.0005) return;
    last.current = g;
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    chainPoints.forEach((c, i) => {
      const k = THREE.MathUtils.smootherstep(g * 1.7 - c.u * 0.7, 0, 1);
      p.lerpVectors(c.from, c.p, k);
      q.setFromAxisAngle(c.from.clone().normalize(), 5).slerp(c.q, k);
      m.compose(p, q, s.setScalar(0.043));
      chain.current.setMatrixAt(i, m);
    });
    chain.current.instanceMatrix.needsUpdate = true;
  });
  const m = studio.metal(metal);
  return (
    <group dispose={null}>
      <instancedMesh ref={chain} args={[link, undefined, chainPoints.length]} material={m} frustumCulled={false} />
      <mesh material={m} position={[0, 0.6, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.075, 0.02, 14, 40]} /></mesh>
      <Stones items={bail} metal={metal} stone={stone} fine={false} />
      <group position={[0, -0.385, 0.04]}>
        <Stones items={haloStones} metal={metal} />
        <group rotation={[Math.PI / 2, 0, 0]} scale={PEAR}>
          <mesh geometry={pear.geo} material={studio.gem(stone, false, pear)} />
          <mesh geometry={pearHead} material={m} />
        </group>
        <Glints points={pearGlints} size={0.4} />
      </group>
    </group>
  );
}

/* ---- Étoile earrings ------------------------------------------------------
   Five pear cuts point inwards to make a star at the ear. A line of small
   brilliants and one large pear hang from a pivot beneath it and swing. */
const pearClaws = mergeGeometries([
  ...[-90, 20, 160].map((az) => claw(pear, az, { base: -0.6, wire: 0.085, reach: 0.2, steps: 30, sides: 10 })),
  outline(pear, { k: 0.8, y: -0.2, wire: 0.055, sides: 8 }),
]);
const dropClaws = mergeGeometries([
  ...[-90, 5, 58, 122, 175].map((az) => claw(pear, az, { base: -0.66, wire: 0.062, reach: 0.17 })),
  outline(pear, { k: 0.8, y: -0.2, wire: 0.04 }),
]);
const PETAL = 0.138, DROP = 0.33;
const petals = Array.from({ length: 5 }, (_, k) => {
  const a = Math.PI / 2 + (k / 5) * Math.PI * 2, d = 0.066 + PETAL * 1.53;
  return { position: [Math.cos(a) * d, Math.sin(a) * d, 0], rotation: [0, 0, a + Math.PI / 2] };
});
const starCore = [{ p: [0, 0, 0.03], r: 0.088 }, { p: [0, -0.2, -0.02], r: 0.03 }, { p: [0, -0.285, -0.02], r: 0.036 }];
const strand = [{ p: [0, -0.05, 0], r: 0.042 }, { p: [0, -0.155, 0], r: 0.052 }, { p: [0, -0.283, 0], r: 0.064 }];
const dropAt = -0.375 - DROP * 1.53;
const dropGlints = [[0.06, 0.2], [-0.1, -0.02], [0.12, -0.1]].map(([x, y]) => [x, dropAt + y, 0.1]);
function PearStone({ stone, metal, head, scale, fine = false, ...at }) {
  const studio = useStudio();
  return (
    <group {...at}>
      <group rotation={[Math.PI / 2, 0, 0]} scale={scale}>
        <mesh geometry={pear.geo} material={studio.gem(stone, fine, pear)} />
        <mesh geometry={head} material={studio.metal(metal)} />
      </group>
    </group>
  );
}
export function Earrings({ metal = "White", stone = "Diamond", swing }) {
  const studio = useStudio();
  const refs = [useRef(), useRef()];
  useFrame(({ clock }) => {
    refs.forEach((r, i) => {
      const s = swing?.current ?? 0;
      r.current.rotation.z = s * (i ? 0.8 : 1) + Math.sin(clock.elapsedTime * 1.1 + i) * 0.025;
      r.current.rotation.x = s * 0.35;
    });
  });
  return (
    <group dispose={null}>
      {[-0.68, 0.68].map((x, i) => (
        <group key={x} position={[x, i ? 0.52 : 0.72, i ? -0.25 : 0.1]} rotation={[0, i ? -0.22 : 0.22, 0]}>
          {petals.map((at, k) => <PearStone key={k} {...at} stone={stone} metal={metal} head={pearClaws} scale={PETAL} fine />)}
          <Stones items={starCore} metal={metal} stone={stone} fine={false} />
          <mesh material={studio.metal(metal)} position={[0, -0.18, -0.05]}><cylinderGeometry args={[0.013, 0.013, 0.34, 12]} /></mesh>
          <group ref={refs[i]} position={[0, -0.34, -0.02]}>
            <mesh material={studio.metal(metal)} position={[0, -0.19, -0.03]}><cylinderGeometry args={[0.011, 0.011, 0.4, 12]} /></mesh>
            <Stones items={strand} metal={metal} stone={stone} />
            <PearStone position={[0, dropAt, 0]} stone={stone} metal={metal} head={dropClaws} scale={DROP} />
            <Glints points={dropGlints} size={0.36} />
          </group>
        </group>
      ))}
    </group>
  );
}

/* ---- Petale bracelet ----------------------------------------------------- */
const line = Array.from({ length: 56 }, (_, i) => {
  const a = (i / 56) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
  return { p: [c * 1.55, s * 1.55, 0], r: 0.084, n: [c * 0.55, s * 0.55, 0.84] };
});
export function Bracelet({ metal = "White", stone = "Diamond" }) {
  const studio = useStudio();
  return (
    <group dispose={null}>
      <Stones items={line} metal={metal} stone={stone} flare={4} />
      <mesh material={studio.metal(metal)} position={[0, 0, -0.06]}><torusGeometry args={[1.51, 0.028, 14, 220]} /></mesh>
    </group>
  );
}

/* ---- Astra cuff and Muse signet ------------------------------------------ */
const cuffGeo = sweep({
  radius: 1.15, arc: Math.PI * 1.7,
  section: (u) => {
    const end = Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, u))), 0.35);
    return { w: 0.05 + 0.36 * end, h: 0.012 + 0.05 * end, ridge: 0.13 * end, at: Math.sin((u - 0.5) * Math.PI * 1.6) * 0.27 };
  },
});
export function Cuff({ metal = "Silver" }) {
  return <mesh geometry={cuffGeo} material={useStudio().metal(metal)} dispose={null} />;
}
const signetGeo = sweep({
  radius: 0.84,
  section: (_, th) => {
    const top = Math.pow(Math.max(0, Math.sin(th)), 5);
    return { w: 0.13 + 0.25 * top, h: 0.075 + 0.07 * top, lift: 0.05 * top };
  },
});
export function Signet({ metal = "Yellow" }) {
  const studio = useStudio(), m = studio.metal(metal);
  return (
    <group dispose={null}>
      <mesh geometry={signetGeo} material={m} />
      <group position={[0, 0.99, 0]} scale={[1, 1, 0.8]}>
        <mesh material={m} position={[0, -0.04, 0]}><cylinderGeometry args={[0.5, 0.4, 0.22, 72]} /></mesh>
        <mesh material={m} position={[0, 0.07, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.475, 0.04, 16, 96]} /></mesh>
        <mesh material={studio.onyx} position={[0, 0.07, 0]} scale={[1, 0.17, 1]}><sphereGeometry args={[0.45, 72, 32]} /></mesh>
      </group>
    </group>
  );
}

const PIECES = { solitaire: Solitaire, layers: Layers, pendant: Pendant, earrings: Earrings, bracelet: Bracelet, cuff: Cuff, signet: Signet };
/* Flattering angle for each piece on its own, plus the camera distance. */
export const PRESENT = {
  solitaire: { rot: [0.8, -0.32, 0], d: 4.9, y: -0.3 },
  layers: { rot: [0.85, -0.5, 0.05], d: 4.8, y: -0.25 },
  pendant: { rot: [0.05, -0.3, 0], d: 4.7, y: -0.1 },
  earrings: { rot: [0, -0.2, 0], d: 5 }, bracelet: { rot: [-0.95, 0.25, 0], d: 7.2 },
  cuff: { rot: [0.55, -0.6, 0.1], d: 6.2 }, signet: { rot: [0.75, -0.55, 0], d: 5 },
};
export function Piece({ type, ...props }) {
  const Shape = PIECES[type];
  return <Shape {...props} />;
}
