import React, { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { Piece, PRESENT } from "./pieces";
import { Studio } from "./studio";

/* One piece on its own, free to turn. */
export default function Viewer({ product, still }) {
  const { rot, d, y = 0 } = PRESENT[product.piece];
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return (
    <Canvas dpr={still ? 1 : [1, 1.75]} camera={{ fov: 30, position: [0, 0, d] }}
      gl={{ alpha: true, antialias: true, preserveDrawingBuffer: !!still, toneMapping: THREE.ACESFilmicToneMapping }}>
      <Suspense fallback={null}>
        <Studio>
          <group rotation={still === "turn" ? [rot[0] * 0.5, rot[1] + 1.15, rot[2]] : rot}>
            <group position={[0, y, 0]}>
              <Piece type={product.piece} metal={product.tone} {...(product.stone === "Diamond" ? { stone: "Diamond" } : {})} />
            </group>
          </group>
        </Studio>
      </Suspense>
      {!still && <OrbitControls enablePan={false} enableZoom={false} autoRotate={!calm} autoRotateSpeed={1.4} />}
    </Canvas>
  );
}
