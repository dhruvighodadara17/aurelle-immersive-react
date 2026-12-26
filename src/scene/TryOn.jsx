import React, { Suspense, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { clamp01, journey, ramp, track } from "./journey";
import { along, buildFinger, middleOf, NAILS, PHOTO } from "./hand";
import { Layers } from "./pieces";
import { Studio } from "./studio";

const RING_BORE = 0.775; // inner radius of the ring model

const vertexShader = /* glsl */ `
  varying vec2 vUv; varying vec2 vP;
  void main() { vUv = uv; vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
/* The photo keeps its own light. All we add is the shade the ring casts on it
   and, underneath, the shadow of the hand on the cloth. */
const skin = /* glsl */ `
  uniform sampler2D map; uniform vec2 centre; uniform vec3 ring; uniform vec2 axis; uniform float worn;
  varying vec2 vUv; varying vec2 vP;
  vec3 shaded(vec3 c) {
    vec2 d = vP + centre - ring.xy;
    float a = dot(d, axis), side = abs(dot(d, vec2(-axis.y, axis.x)));
    float on = worn * smoothstep(1.15, 0.6, side / ring.z);
    float past = max(0.0, abs(a + 0.03) - 0.17 * ring.z / 0.8);
    c *= 1.0 - on * (0.5 * exp(-past * past / 0.006) + 0.16 * exp(-past * past / 0.06)) * vec3(0.72, 0.95, 1.0);
    // The stone's own soft shadow, thrown down and to the right
    vec2 q = d - vec2(axis.y, -axis.x) * 0.2 * ring.z - vec2(0.2, -0.16);
    return c * (1.0 - 0.3 * worn * exp(-dot(q, q) / 0.09) * vec3(0.74, 0.95, 1.0));
  }`;
const photoShader = {
  vertexShader,
  // Drawn first onto an empty canvas, so it can simply replace what is there
  depthTest: false, depthWrite: false, blending: THREE.NoBlending,
  fragmentShader: /* glsl */ `${skin}
    uniform vec4 nails[5]; uniform float tilts[5]; uniform vec2 size; uniform float glint; uniform float sweep;
    // Lacquer: a soft window of light on each nail that slides as the hand or the pointer moves
    float gloss() {
      vec2 px = vUv * size; px.y = size.y - px.y; float g = 0.0;
      for (int i = 0; i < 5; i++) {
        vec2 d = px - nails[i].xy; if (dot(d, d) > 9000.0) continue; float c = cos(tilts[i]), n = sin(tilts[i]);
        vec2 q = vec2(d.x * c + d.y * n, -d.x * n + d.y * c) / nails[i].zw;
        float inside = smoothstep(1.0, 0.82, pow(pow(abs(q.x), 2.4) + pow(abs(q.y), 2.4), 0.4167));
        float a = q.x + q.y * 0.12 - glint, b = q.x + q.y * 0.45 - (sweep * 7.0 - 1.6 - float(i) * 0.75);
        g += inside * (0.5 * exp(-a * a / 0.018) * smoothstep(0.85, 0.3, abs(q.y + 0.1)) + 0.75 * exp(-b * b / 0.05));
      }
      return g;
    }
    void main() {
      vec2 in01 = step(vec2(0.0), vUv) * step(vUv, vec2(1.0));
      vec4 t = texture2D(map, vUv) * vec4(1.0, 1.0, 1.0, in01.x * in01.y);
      float under = 0.0;
      for (int i = 0; i < 20; i++) {
        float r = sqrt((float(i) + 0.5) / 20.0) * 0.05, k = float(i) * 2.39996;
        // Clamped at the lower edge, where the wrist runs out of the picture
        vec2 q = vUv + vec2(-0.012, 0.045) + vec2(cos(k), sin(k) * 1.37) * r;
        under += textureLod(map, vec2(clamp(q.x, 0.002, 0.998), clamp(q.y, 0.004, 0.998)), 4.5).a * step(0.0, q.x);
      }
      under *= 0.05 * 0.46;
      vec4 col = vec4(shaded(t.rgb) + gloss() * vec3(1.0, 0.96, 0.92), 1.0) * t.a + vec4(pow(vec3(0.38, 0.19, 0.1), vec3(2.2)), 1.0) * under * (1.0 - t.a);
      gl_FragColor = vec4(col.rgb / max(col.a, 0.001), col.a);
      #include <colorspace_fragment>
      gl_FragColor.rgb *= gl_FragColor.a;
    }`,
};
/* p (section progress): height of the shot, in hundreds of photo pixels */
const view = track([[0, 19.5], [0.3, 18.5], [0.74, 16.6], [0.86, 16.6], [1, 18]]);
// How far the hand leans, turns towards us, tips and lifts
const turn = track([[0, -0.03], [0.2, 0], [0.34, 0.08], [0.5, 0.06], [0.64, 0.015], [0.8, 0.04], [0.92, -0.075], [1, -0.04]]);
const pose = track([[0, 0.2], [0.2, 0.06], [0.34, -0.1], [0.64, 0.02], [0.78, 0.1], [0.89, -0.3], [1, 0.14]]);
const dip = track([[0, -0.12], [0.3, 0], [0.62, 0.07], [0.76, -0.03], [0.9, 0.05], [1, 0]]);
const lift = track([[0, 0], [0.18, 0], [0.34, 0.3], [0.62, -0.1], [0.72, 0.12], [0.82, 0], [0.92, 0.15], [1, 0]]);
const WRIST = new THREE.Vector3(0.4, -8.6, 0);
// Quick to the knuckle, a pause to ease over it, then home.
const slide = track([[0.3, 0.15], [0.48, 0.42], [0.6, 0.72], [0.67, 0.82], [0.8, 1]]);

function Moment({ section, metal, carat }) {
  const { camera, size } = useThree();
  const map = useTexture("/images/hand.webp");
  const ring = useRef(), group = useRef(), next = useRef();
  const calm = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const finger = useMemo(() => buildFinger(), []);
  // The photo's plane is half as big again, so its shadow has room to fade out
  const cloth = useMemo(() => {
    const g = new THREE.PlaneGeometry((PHOTO.w / 100) * 1.5, (PHOTO.h / 100) * 1.5), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.5 - 0.25, uv.getY(i) * 1.5 - 0.25);
    return g;
  }, []);
  const photo = useMemo(() => {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    return new THREE.ShaderMaterial({ ...photoShader, uniforms: { map: { value: map }, centre: { value: new THREE.Vector2(...middleOf(PHOTO)) }, ring: { value: new THREE.Vector3() }, axis: { value: new THREE.Vector2(1, 0) }, worn: { value: 0 },
      nails: { value: NAILS.map(([x, y, rx, ry]) => new THREE.Vector4(x, y, rx, ry)) }, tilts: { value: NAILS.map((n) => n[4]) }, size: { value: new THREE.Vector2(PHOTO.w, PHOTO.h) }, glint: { value: 0 }, sweep: { value: 0 } } });
  }, [map]);
  const s = useMemo(() => ({
    p: null, x: 0, y: 0, point: new THREE.Vector3(), axis: new THREE.Vector3(), up: new THREE.Vector3(), side: new THREE.Vector3(),
    basis: new THREE.Matrix4(), on: new THREE.Quaternion(), free: new THREE.Quaternion(), twist: new THREE.Quaternion(), euler: new THREE.Euler(), z: new THREE.Vector3(0, 0, 1),
  }), []);

  useFrame(({ clock }, raw) => {
    const dt = Math.min(Math.max(raw, 0.001), 0.05);
    const box = section.current.getBoundingClientRect();
    const goal = clamp01(-box.top / Math.max(1, box.height - window.innerHeight));
    s.p = s.p === null || calm ? goal : THREE.MathUtils.damp(s.p, goal, 5.5, dt);
    const p = s.p, still = calm ? 0 : 1, time = clock.elapsedTime * still;
    s.x = THREE.MathUtils.damp(s.x, journey.pointer.x * still, 3, dt);
    s.y = THREE.MathUtils.damp(s.y, journey.pointer.y * still, 3, dt);

    /* Hand: sweeps in from the lower right, reaches up to meet the ring, gives a
       little as the band passes the knuckle, then turns to show it off. The whole
       hand moves from the wrist, as a model's would. */
    const rise = 2 - ramp(box.top / window.innerHeight, 0.9, 0) - ramp(p, 0, 0.2);
    const lean = turn(p) - rise * 0.17 + s.x * 0.012 + Math.sin(time * 0.6) * 0.006, show = pose(p) + s.x * 0.05 + Math.sin(time * 0.45) * 0.012;
    group.current.rotation.set(dip(p) - s.y * 0.03, show, lean);
    group.current.position.copy(WRIST).applyEuler(group.current.rotation).multiplyScalar(-1).add(WRIST);
    group.current.position.x += rise * 1.3;
    group.current.position.y += lift(p) - rise * 1.5 + Math.sin(time * 0.8) * 0.03;

    /* Ring: floats free, squares up to the fingertip, then slides home */
    const k = clamp01(slide(p)), r = along(k, s.point, s.axis, s.up);
    s.side.crossVectors(s.up, s.axis).normalize();
    s.basis.makeBasis(s.side, s.up, s.axis);
    s.on.setFromRotationMatrix(s.basis);
    s.on.multiply(s.twist.setFromAxisAngle(s.z, Math.sin(k * Math.PI * 3) * 0.14 * (1 - k) + s.x * 0.05));
    const free = 1 - ramp(p, 0.08, 0.32);
    s.free.setFromEuler(s.euler.set(0.5, time * 0.35 + 0.5 + p * 4, 0.1));
    ring.current.quaternion.copy(s.on).slerp(s.free, free);
    ring.current.position.copy(s.point);
    ring.current.position.x -= free * (size.width <= 860 || size.width <= size.height ? 2.4 : 4.4);
    ring.current.position.y -= free * (1.3 + Math.sin(time * 1.2) * 0.08);
    ring.current.scale.setScalar((r / RING_BORE) * (1 + free * 0.5));

    // The next finger hides whatever part of the band passes over the top
    const flat = Math.hypot(s.axis.x, s.axis.y), ux = s.axis.y / flat, uy = -s.axis.x / flat;
    finger.visible = free === 0;
    next.current.visible = free === 0 && k > 0.24;
    next.current.position.set(s.point.x + ux * (r * 0.9 + 1), s.point.y + uy * (r * 0.9 + 1), r * 0.38);
    next.current.rotation.z = Math.atan2(uy, ux);

    const u = photo.uniforms;
    u.ring.value.set(s.point.x, s.point.y, r);
    u.axis.value.set(s.axis.x, s.axis.y).normalize();
    u.worn.value = ramp(k, 0.24, 0.4);
    u.glint.value = -0.38 + show * 2.4 + lean * 2 + s.x * 0.3;
    u.sweep.value = calm ? 0 : ramp(p, 0.78, 0.94);

    /* Camera. Text sits left on wide screens, below on tall ones. The fingertips
       keep their place near the top; the arm simply runs off the lower edge. */
    const aspect = size.width / size.height, stacked = size.width <= 860 || aspect <= 1;
    const shot = stacked ? Math.max(view(p), 18.6) * 1.34 : view(p), unit = size.height / shot;
    camera.position.set(s.x * 0.06 + (stacked ? 2 + 0.3 * ramp(p, 0.8, 0.92) : 0), 7.1 - (stacked ? 0.385 : 0.36) * shot + s.y * 0.04, shot / (2 * Math.tan(THREE.MathUtils.degToRad(7))));
    // Beside the text: centred in the space that is left, never touching the words
    const edge = Math.min(size.width * 0.4, Math.max(20, Math.min(84, size.width * 0.05)) + 345);
    const reach = 4.7;
    const seat = stacked ? size.width / 2 : Math.max((edge + size.width) / 2 - 2 * unit, edge + 24 + reach * unit);
    camera.setViewOffset(size.width, size.height, size.width / 2 - seat, 0, size.width, size.height);
  });

  return (
    <group ref={group}>
      <mesh position={[...middleOf(PHOTO), 0]} material={photo} renderOrder={-10} frustumCulled={false}><primitive object={cloth} attach="geometry" /></mesh>
      <primitive object={finger} />
      <mesh ref={next} renderOrder={-5} frustumCulled={false}><planeGeometry args={[2, 3]} /><meshBasicMaterial colorWrite={false} side={THREE.DoubleSide} /></mesh>
      <group ref={ring}><Layers metal={metal} carat={carat} /></group>
    </group>
  );
}

export default function TryOn({ section, metal, carat, live }) {
  return (
    <Canvas dpr={[1, 1.75]} frameloop={live ? "always" : "never"} camera={{ fov: 14, near: 1, far: 200, position: [0, 0, 40] }}
      gl={{ alpha: true, antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}>
      <Suspense fallback={null}><Studio skin><Moment section={section} metal={metal} carat={carat} /></Studio></Suspense>
    </Canvas>
  );
}
