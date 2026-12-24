import React, { createContext, useContext, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { round } from "./geometry";
import { metals, stones } from "../data";

/* The jeweller's light box: a dim room with softboxes. Built in code, so there
   is no HDRI to download. Metals read a blurred copy; gems read it sharp, with
   extra pinpoints that become fire inside the stone. */
function lightBox(pinpoints, skin) {
  const scene = new THREE.Scene();
  const box = (w, h, pos, power, tint = "#ffffff") => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(power), side: THREE.DoubleSide }),
    );
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  const wall = skin ? (pinpoints ? 0.2 : 0.23) : pinpoints ? 0.22 : 0.78;
  // Walls fall off from ceiling to floor and in broad folds, warm on one side
  // and cool on the other, so no facet or curve reflects one flat tone.
  scene.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(20, 48, 32),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, uniforms: { wall: { value: wall } },
        vertexShader: "varying vec3 d; void main() { d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: `uniform float wall; varying vec3 d;
          void main() {
            vec3 n = normalize(d); float a = atan(n.x, n.z);
            float v = mix(0.3, 1.75, smoothstep(-0.8, 0.95, n.y)) * (1.0 + 0.6 * sin(a * 3.0 + n.y * 2.5) * sqrt(1.0 - n.y * n.y));
            gl_FragColor = vec4(mix(vec3(1.0, 0.92, 0.84), vec3(0.9, 0.96, 1.0), 0.5 + 0.5 * sin(a + 1.0)) * wall * v, 1.0);
          }`,
      }),
    ),
  );
  box(9, 5, [0, 10, 2], 5.5, "#fff6ee");
  box(2.2, 11, [-9, 2, 4], 6, "#ffffff");
  box(1.2, 11, [9, 1, 5], 5, "#ffeadb");
  box(7, 2, [3, 5, 10], 2.6, "#ffffff");
  box(8, 3, [0, 1, -11], 2.2, "#ffe3d6");
  box(5, 5, [0, -10, 3], 0.7, "#ffd9c9");
  // Dark cards give polished metal its edges; the warm strip is light off the floor.
  if (!skin) {
    box(12, 2.6, [0, -9, 4], 2.6, "#ffd9ae");
    const card = pinpoints ? [0.04, "#6b5644"] : [0.24, "#a87c52"];
    box(2.6, 14, [5.5, 0, 9], ...card);
    box(3, 14, [-7, -1, -7], ...card);
    box(12, 2.4, [0, -6, 8], ...card);
  }
  // Worn on a hand, the lower half of everything mirrors skin.
  if (skin) {
    box(16, 16, [0, -2, -9], pinpoints ? 0.55 : 0.95, "#e6bba6");
    box(10, 3, [0, 7, 9], 3.4, "#fffaf4");
  }
  if (pinpoints) {
    for (let i = 0; i < 46; i++) {
      // Even spread over the sphere, no randomness, so every visit matches.
      const y = 1 - (2 * (i + 0.5)) / 46;
      const r = Math.sqrt(1 - y * y), a = i * 2.39996;
      const s = 0.7 + ((i * 7) % 5) * 0.32;
      box(s, s, [Math.cos(a) * r * 12, y * 12, Math.sin(a) * r * 12], 3 + ((i * 3) % 4) * 1.6);
    }
  }
  return scene;
}

const gemVertex = /* glsl */ `
  varying vec3 vPos; varying vec3 vN; varying vec3 vCam; varying mat3 vToWorld;
  void main() {
    mat4 m = modelMatrix;
    #ifdef USE_INSTANCING
      m = m * instanceMatrix;
    #endif
    vPos = position; vN = normal;
    vCam = (inverse(m) * vec4(cameraPosition, 1.0)).xyz;
    vToWorld = mat3(m);
    gl_Position = projectionMatrix * viewMatrix * m * vec4(position, 1.0);
  }`;
const gemFragment = /* glsl */ `
  uniform samplerCube env; uniform vec4 planes[FACETS]; uniform vec3 tint; uniform float gain;
  varying vec3 vPos; varying vec3 vN; varying vec3 vCam; varying mat3 vToWorld;
  vec3 look(vec3 d) { return textureLod(env, normalize(vToWorld * d), 0.0).rgb; }
  vec3 trace(vec3 from) {
    vec3 n = normalize(vN);
    vec3 rd = normalize(from - vCam);
    float facing = clamp(-dot(rd, n), 0.0, 1.0);
    float fres = 0.17 + 0.83 * pow(1.0 - facing, 5.0);
    vec3 surface = look(reflect(rd, n));
    vec3 o = from, d = refract(rd, n, 1.0 / 2.42), hn = n;
    float travel = 0.0; vec3 inside = vec3(0.0); float left = 1.0;
    for (int b = 0; b < BOUNCES; b++) {
      float t = 1e3;
      for (int i = 0; i < FACETS; i++) {
        float k = dot(planes[i].xyz, d);
        if (k > 1e-4) {
          float s = (planes[i].w - dot(planes[i].xyz, o)) / k;
          if (s > 1e-4 && s < t) { t = s; hn = planes[i].xyz; }
        }
      }
      if (t > 1e2) break;
      o += d * t; travel += t;
      // Red, green and blue leave at slightly different angles: that is fire.
      vec3 r = refract(d, -hn, 2.38), g = refract(d, -hn, 2.42), bl = refract(d, -hn, 2.47);
      if (dot(g, g) > 0.0) {
        vec3 leaving = vec3(look(dot(r, r) > 0.0 ? r : g).r, look(g).g, look(dot(bl, bl) > 0.0 ? bl : g).b);
        inside += leaving * left * 0.86; left *= 0.14;
        if (left < 0.05) break;
      }
      d = reflect(d, hn);
    }
    inside += look(d) * left * 0.5;
    return inside * pow(tint, vec3(0.45 + travel * 0.28)) * gain * (1.0 - fres) + surface * fres;
  }
  void main() {
    gl_FragColor = vec4(trace(vPos), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const StudioContext = createContext(null);
export const useStudio = () => useContext(StudioContext);

export function Studio({ children, skin = false }) {
  const { gl, scene } = useThree();
  const studio = useMemo(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    scene.environment = pmrem.fromScene(lightBox(false, skin), 0.015).texture;
    const target = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType });
    const tone = gl.toneMapping;
    gl.toneMapping = THREE.NoToneMapping;
    new THREE.CubeCamera(0.1, 50, target).update(gl, lightBox(true, skin));
    gl.toneMapping = tone;

    const cache = {};
    const once = (key, make) => (cache[key] ??= make());
    return {
      metal: (name) => once("m" + name, () =>
        new THREE.MeshStandardMaterial({ color: metals[name], metalness: 1, roughness: 0.15, envMapIntensity: 1.8, side: THREE.DoubleSide })),
      // `fine` stones are a few pixels wide: fewer bounces, same look.
      gem: (name, fine, cut = round) => once("g" + name + fine + cut.geo.uuid, () =>
        new THREE.ShaderMaterial({
          vertexShader: gemVertex, fragmentShader: gemFragment,
          defines: { BOUNCES: fine ? 3 : 6, FACETS: cut.planes.length },
          uniforms: {
            env: { value: target.texture }, planes: { value: cut.planes },
            tint: { value: new THREE.Color(stones[name]) }, gain: { value: name === "Diamond" ? 1.6 : 2.4 },
          },
        })),
      onyx: once("onyx", () =>
        new THREE.MeshPhysicalMaterial({ color: "#070608", roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02 })),
    };
  }, [gl, scene, skin]);
  return <StudioContext.Provider value={studio}>{children}</StudioContext.Provider>;
}
