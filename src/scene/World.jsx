import React, { Suspense, useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";
import { ROOMS } from "../data";
import { clamp01, journey, ramp, track } from "./journey";
import { Bracelet, Earrings, Pendant, Piece, Solitaire } from "./pieces";
import { Studio } from "./studio";

/* Chapters: 0 opening, 1 stone, 2 making, 3 pendant, 4 earrings, 5 bracelet,
   6 atelier. Pieces hang one below the other, except the atelier, which sits
   directly behind the bracelet so the camera can fly through to reach it. */
const GAP = 8;
const AT = { ring: [0, 0, 0], pendant: [0, -GAP, 0], earrings: [0, -2 * GAP, 0], bracelet: [0, -3 * GAP, 0], atelier: [0, -3 * GAP, -10] };

/* t, look-at x y z, distance, azimuth, elevation, frame shift x y (fractions of the screen) */
const SHOTS = [
  [0.0, 0, 0.16, 0, 5.7, 0.62, 0.2, 0, 0.055],
  [0.45, 0, 0.2, 0, 5.2, 0.0, 0.3, 0, 0.07],
  [1.0, 0, 1.12, 0, 2.9, -0.55, 0.42, 0.2, 0.0],
  [1.4, 0, 1.18, 0, 2.1, -1.15, 0.75, 0.22, 0.0],
  [1.8, 0, 1.18, 0, 1.8, -1.6, 1.1, 0.2, 0.0],
  [2.12, 0, 0.62, 0, 8.8, -0.9, 0.24, 0.05, -0.02],
  [2.65, 0, 0.62, 0, 8.5, -0.66, 0.3, 0.05, -0.02],
  [2.82, 0, 0.1, 0, 6.6, -0.55, 0.2, 0.05, 0.0],
  [3.05, 0, -GAP + 0.55, 0, 6.6, -0.5, 0.0, 0.18, 0.0],
  [3.8, 0, -GAP - 0.02, 0, 4.3, 0.4, 0.06, 0.18, 0.0],
  [4.05, 0, -2 * GAP - 0.05, 0, 6.4, -0.45, 0.04, -0.18, 0.0],
  [4.8, 0, -2 * GAP - 0.1, 0, 5.6, 0.4, 0.02, -0.18, 0.0],
  [5.05, 0, -3 * GAP, 0, 7.4, 0.75, 0.62, 0.17, 0.0],
  [5.35, 0, -3 * GAP, 0, 6.6, 0.4, 0.3, 0.15, 0.0],
  [5.6, 0, -3 * GAP, 0, 4.0, 0.0, 0.0, 0.0, 0.0],
  [5.84, 0, -3 * GAP, 0, -1.6, 0.0, 0.0, 0.0, 0.0],
  [6.08, 0, -3 * GAP, 0, -4.6, 0.0, 0.0, 0.19, 0.0],
];
const shot = [1, 2, 3, 4, 5, 6, 7, 8].map((c) => track(SHOTS.map((k) => [k[0], k[c]])));

// How far to raise the piece on tall screens, where text sits below it.
const LIFT = track([[0, 0.05], [0.6, 0.08], [1, 0.15], [1.8, 0.15], [2.1, 0.09], [2.8, 0.09], [3.05, 0.2], [5.3, 0.2], [5.6, 0], [5.84, 0], [6.06, 0.235]]);

const ROOM_KEYS = [
  [0, "gold"], [0.8, "gold"], [1.0, "ember"], [1.8, "ember"], [2.02, "gold"], [2.8, "gold"], [3, "rose"], [3.8, "rose"],
  [4, "pearl"], [4.8, "pearl"], [5, "smoke"], [5.65, "smoke"], [5.95, "atelier"],
];
const ATELIER_ROOM = { Yellow: "gold", Rose: "rose", White: "pearl" };
const colours = Object.fromEntries(Object.entries(ROOMS).map(([k, v]) => [k, v.map((c) => new THREE.Color(c))]));

const LABELS = { stone: [0.32, 2.37, 0], sides: [0.85, 1.85, 0], claws: [-0.3, 1.5, 0], pave: [1.07, 0.74, 0], band: [0.86, -0.2, 0] };

function Director({ config, onReady }) {
  const { camera, size, gl } = useThree();
  const refs = { ring: useRef(), pendant: useRef(), earrings: useRef(), bracelet: useRef(), atelier: useRef() };
  const burst = useRef(0), gather = useRef(0), swing = useRef(0), swingV = useRef(0), intro = useRef(0);
  const look = useRef({ x: 0, y: 0 }), spin = useRef({ x: 0, y: 0 });
  const mix = useRef([0, 1, 2, 3].map(() => new THREE.Color()));
  const atelierRoom = useRef(null), flyCopy = useRef(null);
  const calm = useRef(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const v = useRef(new THREE.Vector3());

  useEffect(() => { onReady(); }, [onReady]);

  useFrame((_, rawDt) => {
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05), j = journey;
    const before = j.t;
    j.t = calm.current ? j.target : THREE.MathUtils.damp(j.t, j.target, 5.5, dt);
    const t = j.t;
    j.velocity = THREE.MathUtils.damp(j.velocity, (t - before) / dt, 8, dt);
    intro.current = calm.current ? 1 : Math.min(1, intro.current + dt / 2.2);
    const enter = 1 - Math.pow(1 - intro.current, 4);

    /* Camera */
    const [tx, ty, tz, d0, az0, el0, sx0, sy0] = shot.map((f) => f(t));
    const aspect = size.width / size.height, tall = clamp01((1.15 - aspect) / 0.6);
    const near = Math.max(0.45, clamp01((d0 - 1.2) / 2.5));
    const d = d0 > 0 ? d0 * (1 + tall * 0.75 * near) + (1 - enter) * 3 : d0 + tall * 5 * ramp(t, 5.86, 6.06);
    const steady = 1 - ramp(t, 5.4, 5.6) + ramp(t, 5.9, 6.05) * 0.5;
    look.current.x = THREE.MathUtils.damp(look.current.x, j.pointer.x, 3, dt);
    look.current.y = THREE.MathUtils.damp(look.current.y, j.pointer.y, 3, dt);
    const drift = calm.current ? 0 : steady;
    const az = az0 + look.current.x * 0.16 * drift - (1 - enter) * 1.4, el = el0 + look.current.y * 0.1 * drift;
    v.current.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    camera.position.set(tx, ty, tz).addScaledVector(v.current, d);
    camera.rotation.set(-el, az, 0, "YXZ");
    // Text sits beside the piece on wide screens and below it on tall ones.
    const sx = sx0 * (1 - tall), sy = sy0 * (1 - tall) + LIFT(t) * tall;
    camera.near = 0.05;
    camera.setViewOffset(size.width, size.height, -sx * size.width, sy * size.height, size.width, size.height);

    /* Pieces */
    const show = (k, a, b) => { if (refs[k].current) refs[k].current.visible = t > a && t < b; };
    show("ring", -1, 3.05); show("pendant", 2.75, 4.05); show("earrings", 3.75, 5.05); show("bracelet", 4.75, 5.98); show("atelier", 5.3, 9);
    burst.current = ramp(t, 2.0, 2.3) * (1 - ramp(t, 2.62, 2.84));
    gather.current = ramp(t, 2.85, 3.42);
    swingV.current += (-swing.current * 42 - swingV.current * 2.2 + j.velocity * 11) * dt;
    swing.current = THREE.MathUtils.clamp(swing.current + swingV.current * dt, -0.6, 0.6);
    if (refs.bracelet.current) refs.bracelet.current.rotation.z = t * 1.3;
    if (refs.atelier.current) {
      spin.current.x = THREE.MathUtils.damp(spin.current.x, j.drag.x, 6, dt);
      spin.current.y = THREE.MathUtils.damp(spin.current.y, j.drag.y, 6, dt);
      if (!calm.current && !j.dragging && t > 5.9) j.drag.x += dt * 0.16;
      refs.atelier.current.rotation.set(spin.current.y + 0.22, spin.current.x - 0.6, 0);
    }

    /* Room colour, shared with the page through CSS variables */
    const want = colours[ATELIER_ROOM[config.metal]];
    atelierRoom.current ??= want.map((c) => c.clone());
    atelierRoom.current.forEach((c, q) => c.lerp(want[q], 1 - Math.exp(-4 * dt)));
    const room = (n) => (n === "atelier" ? atelierRoom.current : colours[n]);
    let i = 0;
    while (i < ROOM_KEYS.length - 2 && t > ROOM_KEYS[i + 1][0]) i++;
    const [ta, na] = ROOM_KEYS[i], [tb, nb] = ROOM_KEYS[i + 1], k = ramp(t, ta, tb);
    mix.current.forEach((c, q) => c.copy(room(na)[q]).lerp(room(nb)[q], k));
    if (j.room) {
      const s = j.room.style;
      ["--room", "--room-edge", "--ink", "--glow"].forEach((name, q) => s.setProperty(name, "#" + mix.current[q].getHexString()));
      // The light stays behind the piece as it moves around the frame
      s.setProperty("--glow-x", (50 + sx * 100).toFixed(1) + "%");
      s.setProperty("--glow-y", (50 - sy * 100).toFixed(1) + "%");
    }

    if (j.silk) j.silk.style.opacity = (1 - 0.45 * ramp(t, 0.3, 0.9)).toFixed(3);
    /* Shadow on the floor where the opening ring stands */
    if (j.floor) {
      const a = 1 - ramp(t, 0.1, 0.6);
      j.floor.style.opacity = a.toFixed(3);
      if (a > 0) {
        camera.updateMatrixWorld();
        v.current.set(0, -0.86, 0).project(camera);
        j.floor.style.transform = `translate(-50%, -50%) translate(${(v.current.x * 0.5 * size.width).toFixed(1)}px, ${((0.5 - v.current.y * 0.5) * size.height).toFixed(1)}px)`;
      }
    }

    /* Giant names behind the pieces */
    for (const [key, el] of Object.entries(j.words)) {
      if (!el) continue;
      const c = +key, a = c === 0 ? 1 - ramp(t, 0.25, 0.75) : ramp(t, c - 0.1, c + 0.12) * (1 - ramp(t, c + (c === 5 ? 0.45 : 0.75), c + (c === 5 ? 0.6 : 0.95)));
      el.style.opacity = a.toFixed(3);
      el.style.visibility = a < 0.005 ? "hidden" : "visible";
      el.style.transform = c === 0 ? `scale(${1 + t * 0.35})` : `translateX(${((c + 0.4 - t) * 16).toFixed(2)}vw)`;
    }

    /* The bracelet’s text clears the way before the camera flies through */
    const copy = (flyCopy.current ??= document.querySelector("#bracelet .copy"));
    if (copy) {
      const a = 1 - ramp(t, 5.3, 5.44);
      copy.style.opacity = a.toFixed(3);
      copy.style.visibility = a < 0.01 ? "hidden" : "visible";
    }

    /* Callouts that track the opened ring */
    const on = ramp(t, 2.2, 2.32) * (1 - ramp(t, 2.6, 2.68));
    camera.updateMatrixWorld();
    for (const [key, p] of Object.entries(LABELS)) {
      const el = j.labels[key];
      if (!el) continue;
      el.style.opacity = on.toFixed(3);
      el.style.visibility = on < 0.01 ? "hidden" : "visible";
      if (on < 0.01) continue;
      v.current.set(...p).project(camera);
      el.style.transform = `translate(${((v.current.x * 0.5 + 0.5) * size.width).toFixed(1)}px, ${((0.5 - v.current.y * 0.5) * size.height).toFixed(1)}px)`;
    }
  });

  return (
    <>
      <group ref={refs.ring} position={AT.ring}><Solitaire metal="Yellow" burst={burst} /></group>
      <group ref={refs.pendant} position={AT.pendant}><Pendant gather={gather} /></group>
      <group ref={refs.earrings} position={AT.earrings}><Earrings swing={swing} /></group>
      <group ref={refs.bracelet} position={AT.bracelet}><Bracelet /></group>
      <group ref={refs.atelier} position={AT.atelier}><group {...(config.piece === "solitaire" ? { "position-y": -0.09, scale: 0.88 } : { "position-y": 0, scale: 1 })}><Piece type={config.piece} metal={config.metal} stone={config.stone} /></group></group>
    </>
  );
}

export default function World({ config }) {
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio || 1, 1.75));
  const [live, setLive] = useState(true), [ready, setReady] = useState(false);
  useEffect(() => {
    const check = () => setLive(!journey.covered);
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, []);
  return (
    <div className={"world" + (ready ? " is-ready" : "")} aria-hidden="true">
      <Canvas
        dpr={dpr} frameloop={live ? "always" : "never"} camera={{ fov: 30, near: 0.05, far: 60 }}
        gl={{ alpha: true, antialias: true, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping }}
      >
        <PerformanceMonitor flipflops={4} bounds={() => [38, 57]} onDecline={() => setDpr((d) => Math.max(0.7, d - 0.25))} />
        <Suspense fallback={null}>
          <Studio><Director config={config} onReady={() => setReady(true)} /></Studio>
        </Suspense>
      </Canvas>
    </div>
  );
}
