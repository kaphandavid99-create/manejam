"use client";

/* eslint-disable react-hooks/immutability -- R3F animation loop mutates scene objects every frame by design */

import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

const NAVY = "#172b4d";
const TEAL = "#159a91";
const AMBER = "#e8a33d";

const COLS = 6;
const ROWS = 4;
const SPACING = 0.62;

/** Living bar-chart skyline with floating coins. */
function CommercePulse() {
  const bars = useRef<(THREE.Mesh | null)[]>([]);
  const coins = useRef<(THREE.Group | null)[]>([]);
  const wave = useMemo(() => new Float32Array(COLS * ROWS), []);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();

    // Bars breathe in a traveling wave; taller bars toward the back-right
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const i = r * COLS + c;
        const mesh = bars.current[i];
        if (!mesh) continue;
        const phase = c * 0.55 + r * 0.35;
        const target =
          0.25 +
          Math.abs(Math.sin(t * 1.1 + phase)) * 0.75 +
          Math.sin(t * 0.4 + c * 0.8) * 0.08 +
          (c / COLS) * 0.4;
        wave[i] += (target - wave[i]) * 0.08;
        mesh.scale.y = Math.max(0.05, wave[i]);
        mesh.position.y = wave[i] / 2 - 1.2;

        const mat = mesh.material as THREE.MeshStandardMaterial;
        const heat = THREE.MathUtils.clamp(wave[i] / 1.6, 0, 1);
        mat.color.set(heat > 0.62 ? AMBER : TEAL).lerp(new THREE.Color(NAVY), 1 - heat * 1.4);
        mat.emissive.set(heat > 0.62 ? AMBER : TEAL);
        mat.emissiveIntensity = 0.12 + heat * 0.25;
      }
    }

    // Coins drift and spin on lazy orbits
    coins.current.forEach((coin, i) => {
      if (!coin) return;
      const a = t * (0.25 + i * 0.07) + i * 2.1;
      const radius = 3.4 + i * 0.55;
      coin.position.set(Math.cos(a) * radius, Math.sin(t * 0.7 + i) * 0.5 + 0.4 + i * 0.35, Math.sin(a) * radius * 0.55);
      coin.rotation.x = t * (0.6 + i * 0.2);
      coin.rotation.y = t * (0.9 + i * 0.15);
    });
  });

  const barPositions = useMemo(() => {
    const arr: [number, number][] = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        arr.push([(c - (COLS - 1) / 2) * SPACING, (r - (ROWS - 1) / 2) * SPACING]);
      }
    }
    return arr;
  }, []);

  return (
    <group position={[0, -0.4, -1.4]} rotation={[0.35, 0, 0]}>
      {/* Bars */}
      {barPositions.map(([x, z], i) => (
        <mesh
          key={i}
          ref={(el) => { bars.current[i] = el; }}
          position={[x, -1.2, z]}
          castShadow
        >
          <boxGeometry args={[0.34, 1, 0.34]} />
          <meshStandardMaterial color={TEAL} roughness={0.35} metalness={0.25} />
        </mesh>
      ))}

      {/* Base slab */}
      <mesh position={[0, -1.32, 0]}>
        <boxGeometry args={[COLS * SPACING + 0.4, 0.08, ROWS * SPACING + 0.4]} />
        <meshStandardMaterial color={NAVY} roughness={0.5} metalness={0.3} />
      </mesh>

      {/* Orbiting coins */}
      {[0, 1, 2].map((i) => (
        <group key={`coin-${i}`} ref={(el) => { coins.current[i] = el; }}>
          <mesh>
            <torusGeometry args={[0.28, 0.09, 12, 32]} />
            <meshStandardMaterial
              color={i === 1 ? AMBER : TEAL}
              emissive={i === 1 ? AMBER : TEAL}
              emissiveIntensity={0.35}
              metalness={0.8}
              roughness={0.25}
            />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.22, 0.22, 0.05, 24]} />
            <meshStandardMaterial color={NAVY} metalness={0.7} roughness={0.3} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function BusinessScene({ className }: { className?: string }) {
  return (
    <div className={className ?? "h-44 w-full"} aria-hidden>
      <Canvas camera={{ position: [0, 1.6, 7.5], fov: 42 }} gl={{ antialias: true, alpha: true }} dpr={[1, 2]}>
        <ambientLight intensity={0.65} />
        <directionalLight position={[5, 8, 6]} intensity={1.2} />
        <pointLight position={[-5, 3, 4]} intensity={10} color={TEAL} />
        <CommercePulse />
      </Canvas>
    </div>
  );
}
