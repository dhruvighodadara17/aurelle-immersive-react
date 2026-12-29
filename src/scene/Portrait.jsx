import React, { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { clamp01, journey, ramp, track } from "./journey";
import { along, buildFinger, middleOf, PHOTO } from "./portraitHand";
import { Layers } from "./pieces";
import { Studio } from "./studio";

const RING_BORE = 0.775; // inner radius of the ring model

const vertexShader = /* glsl */ `
  varying vec2 vUv; varying vec2 vP;
  void main() { vUv = uv; vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
/* The photo keeps its own light and its own shadow. All we add is the shade the ring casts on it. */
const photoShader = {
  vertexShader,
  // Drawn first onto an empty canvas, so it can simply replace what is there
  depthTest: false, depthWrite: false, blending: THREE.NoBlending,
  fragmentShader: /* glsl */ `
    uniform sampler2D map; uniform vec2 centre; uniform vec3 ring; uniform vec2 axis; uniform float worn;
    varying vec2 vUv; varying vec2 vP;
    void main() {
      vec4 t = texture2D(map, vUv);
      vec2 d = vP + centre - ring.xy;
      float a = dot(d, axis), side = abs(dot(d, vec2(-axis.y, axis.x)));
      float on = worn * smoothstep(1.15, 0.6, side / ring.z);
      // It lies along the band, which bows towards the fingertip
      float bow = 0.27 * sqrt(max(0.0, ring.z * ring.z - side * side));
      float past = max(0.0, abs(a - bow + 0.05) - 0.15 * ring.z / 0.8);
      vec3 c = t.rgb * (1.0 - on * (0.42 * exp(-past * past / 0.004) + 0.16 * exp(-past * past / 0.05)) * vec3(0.72, 0.95, 1.0));
      // The stone's own soft shadow, thrown down and to the right
      vec2 q = d - vec2(0.16, 0.12);
      c *= 1.0 - 0.3 * worn * exp(-dot(q, q) / 0.09) * vec3(0.74, 0.95, 1.0);
      gl_FragColor = vec4(c, t.a);
      #include <colorspace_fragment>
      gl_FragColor.rgb *= gl_FragColor.a;
    }`,
};

/* The crease between two fingers: the band darkens as it slips in */
const creaseShader = {
  transparent: true, depthTest: false, depthWrite: false,
  vertexShader: "varying vec2 q; void main() { q = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: /* glsl */ `
    uniform float worn; varying vec2 q;
    void main() { gl_FragColor = vec4(0.16, 0.05, 0.025, worn * 0.8 * exp(-q.x * q.x * 9.0 - q.y * q.y * 4.0) * smoothstep(1.0, 0.7, max(abs(q.x), abs(q.y)))); }`,
};

/* p: section progress */
const HOME = 0.72; // section progress at which the ring is on and the camera moves in
const TIP = -5.62, ARM = 9.8; // where the longest finger ends and the photo runs out
const LIFT = 0.5; // the neighbouring fingers hide any part of the band lower than this (in radii)
// Quick to the knuckle, a pause to ease over it, then home.
const slide = track([[0.2, 0], [0.4, 0.42], [0.52, 0.72], [0.59, 0.82], [0.72, 1]]);

function Moment({ section, metal, carat, close, onArrive }) {
  const { camera, size, gl, scene } = useThree();
  const map = useTexture("/images/hand-portrait.webp");
  const ring = useRef(), group = useRef(), above = useRef(), below = useRef(), crease = useRef();
  const calm = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const finger = useMemo(() => buildFinger(), []);
  const photo = useMemo(() => {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    return new THREE.ShaderMaterial({ ...photoShader, uniforms: { map: { value: map }, centre: { value: new THREE.Vector2(...middleOf(PHOTO)) }, ring: { value: new THREE.Vector3() }, axis: { value: new THREE.Vector2(1, 0) }, worn: { value: 0 } } });
  }, [map]);
  const shade = useMemo(() => ({ worn: { value: 0 } }), []);
  const s = useMemo(() => ({
    p: null, home: null, near: close ? 1 : 0, x: 0, y: 0, point: new THREE.Vector3(), axis: new THREE.Vector3(), up: new THREE.Vector3(), side: new THREE.Vector3(),
    basis: new THREE.Matrix4(), on: new THREE.Quaternion(), free: new THREE.Quaternion(), twist: new THREE.Quaternion(), euler: new THREE.Euler(), z: new THREE.Vector3(0, 0, 1),
  }), []);

  // Get the graphics card ready while the section is still off screen, so it does not stall on arrival
  useEffect(() => {
    gl.initTexture(map);
    gl.compileAsync(scene, camera).catch(() => {});
  }, [gl, scene, camera, map]);

  useFrame(({ clock }, raw) => {
    const dt = Math.min(Math.max(raw, 0.001), 0.05);
    const box = section.current.getBoundingClientRect();
    const goal = clamp01(-box.top / Math.max(1, box.height - window.innerHeight));
    s.p = s.p === null || calm ? goal : THREE.MathUtils.damp(s.p, goal, 5.5, dt);
    // Only on crossing, so the buttons keep whatever the visitor picks in between
    const home = s.p > HOME;
    if (home !== s.home) { s.home = home; onArrive(home); }
    const p = s.p, still = calm ? 0 : 1, time = clock.elapsedTime * still;
    s.x = THREE.MathUtils.damp(s.x, journey.pointer.x * still, 3, dt);
    s.y = THREE.MathUtils.damp(s.y, journey.pointer.y * still, 3, dt);

    /* Hand: glides in from the right and never sits perfectly still */
    const rise = 2 - ramp(box.top / window.innerHeight, 0.9, 0) - ramp(p, 0, 0.12);
    group.current.position.set(rise * 3 + Math.sin(time * 0.5) * 0.02, -rise * 0.4 + Math.sin(time * 0.8) * 0.025, 0);
    group.current.rotation.z = rise * 0.04 + Math.sin(time * 0.6) * 0.002;

    /* Ring: floats free, squares up to the fingertip, then slides home */
    const k = clamp01(slide(p)), r = along(k, s.point, s.axis, s.up);
    s.side.crossVectors(s.up, s.axis).normalize();
    s.basis.makeBasis(s.side, s.up, s.axis);
    s.on.setFromRotationMatrix(s.basis);
    s.on.multiply(s.twist.setFromAxisAngle(s.z, Math.sin(k * Math.PI * 3) * 0.14 * (1 - k) + s.x * 0.05));
    const free = 1 - ramp(p, 0.04, 0.22);
    s.free.setFromEuler(s.euler.set(0.5, time * 0.35 + 0.5 + p * 4, 0.1));
    ring.current.quaternion.copy(s.on).slerp(s.free, free);
    ring.current.position.copy(s.point);
    ring.current.position.x += free * 1.6;
    ring.current.position.y -= free * (3.1 + Math.sin(time * 1.2) * 0.08);
    ring.current.scale.setScalar((r / RING_BORE) * (1 + free * 0.75));

    // Either side the band slips down between the fingers
    for (const [ref, way, from] of [[above, 1, 0.14], [below, -1, 0.5]]) {
      const x = s.axis.y * way, y = -s.axis.x * way;
      ref.current.visible = free === 0 && k > from;
      ref.current.position.set(s.point.x + x * (r * 0.96 + 1), s.point.y + y * (r * 0.96 + 1), r * LIFT);
      ref.current.rotation.z = Math.atan2(y, x);
    }

    crease.current.position.set(s.point.x + s.axis.y * -r * 0.95, s.point.y + s.axis.x * r * 0.95, 0);
    crease.current.rotation.z = Math.atan2(s.axis.x, -s.axis.y);
    crease.current.material.uniforms.worn.value = ramp(k, 0.5, 0.8);

    const u = photo.uniforms;
    u.ring.value.set(s.point.x, s.point.y, r);
    u.axis.value.set(s.axis.x, s.axis.y).normalize();
    u.worn.value = ramp(k, 0.24, 0.4);

    /* Camera: the whole hand, or in close on the ring */
    s.near = calm ? +close : THREE.MathUtils.damp(s.near, +close, 2.6, dt);
    const near = s.near * s.near * (3 - 2 * s.near), stacked = size.width <= 860 || size.width <= size.height;
    // The fingertips stop just short of the words and the arm runs off the right edge
    const words = Math.min(size.width * 0.4, Math.max(20, Math.min(84, size.width * 0.05)) + 345);
    const tip = stacked ? 46 : words + 66, room = size.width - tip;
    const whole = Math.min(Math.max(room / (ARM - TIP), size.height / (stacked ? 9 : 12)), room / 9); // pixels to a unit
    const tight = stacked ? whole * 1.5 : Math.max(whole, Math.min(whole * 1.55, room / 8));
    const unit = THREE.MathUtils.lerp(whole, tight, near), held = TIP + (size.width / 2 - tip) / unit;
    const shot = size.height / unit;
    camera.position.set((stacked ? THREE.MathUtils.lerp(held, 0.3, near) : held) + s.x * 0.06, THREE.MathUtils.lerp(-0.6, -0.3, near) + (stacked ? 0 : 24 / unit) + s.y * 0.06, shot / (2 * Math.tan(THREE.MathUtils.degToRad(7))));
  });

  return (
    <group ref={group}>
      <mesh position={[...middleOf(PHOTO), 0]} material={photo} renderOrder={-10} frustumCulled={false}><planeGeometry args={[PHOTO.w / 100, PHOTO.h / 100]} /></mesh>
      <primitive object={finger} />
      {[above, below].map((ref, i) => (
        <mesh key={i} ref={ref} renderOrder={-5} frustumCulled={false}><planeGeometry args={[2, 3]} /><meshBasicMaterial colorWrite={false} side={THREE.DoubleSide} /></mesh>
      ))}
      <mesh ref={crease} renderOrder={10}><planeGeometry args={[0.42, 1.1]} /><shaderMaterial args={[creaseShader]} uniforms={shade} /></mesh>
      <group ref={ring}><Layers metal={metal} carat={carat} /></group>
    </group>
  );
}

export default function Portrait({ live, ...moment }) {
  return (
    <Canvas dpr={[1, 2]} frameloop={live ? "always" : "never"} camera={{ fov: 14, near: 1, far: 200, position: [0, 0, 40] }}
      gl={{ alpha: true, antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}>
      <Suspense fallback={null}><Studio skin><Moment {...moment} /></Studio></Suspense>
    </Canvas>
  );
}
