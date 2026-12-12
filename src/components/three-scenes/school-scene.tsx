"use client";

/* eslint-disable react-hooks/immutability -- R3F animation loop mutates scene objects every frame by design */

import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

const NAVY = "#172b4d";
const TEAL = "#159a91";
const GOLD = "#d9a441";

/** Deterministic pseudo-random in [0,1) — stable across renders. */
function rand(i: number, salt = 0) {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function dotTexture() {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.4, "rgba(255,255,255,0.4)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

/** Central knowledge orb wrapped in three tilted electron rings. */
function ScholarAtom() {
  const root = useRef<THREE.Group>(null);
  const rings = useRef<(THREE.Group | null)[]>([]);
  const orb = useRef<THREE.Mesh>(null);
  const sparks = useRef<THREE.Points>(null);

  const sparkData = useMemo(() => {
    const count = 90;
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rand(i, 1) - 0.5) * 10;
      positions[i * 3 + 1] = (rand(i, 2) - 0.5) * 7;
      positions[i * 3 + 2] = (rand(i, 3) - 0.5) * 4;
      seeds[i * 2] = rand(i, 4) * Math.PI * 2;
      seeds[i * 2 + 1] = 0.25 + rand(i, 5) * 0.6;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      size: 0.14,
      map: dotTexture(),
      color: GOLD,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return { geometry, material, seeds };
  }, []);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    const g = root.current;
    if (!g) return;

    g.rotation.y = t * 0.18;
    g.rotation.x = Math.sin(t * 0.22) * 0.12;
    g.position.y = Math.sin(t * 0.5) * 0.18;

    if (orb.current) orb.current.rotation.y = -t * 0.35;
    rings.current.forEach((ring, i) => {
      if (!ring) return;
      ring.rotation.z = t * (0.4 + i * 0.15) * (i % 2 === 0 ? 1 : -1);
      const electron = ring.children[0] as THREE.Mesh | undefined;
      if (electron) electron.rotation.y = t * (1.2 + i * 0.4);
    });

    const pts = sparks.current;
    if (pts) {
      const pos = sparkData.geometry.attributes.position as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      for (let i = 0; i < sparkData.seeds.length / 2; i++) {
        const speed = sparkData.seeds[i * 2 + 1];
        const phase = sparkData.seeds[i * 2];
        arr[i * 3 + 1] += speed * delta;
        arr[i * 3] += Math.sin(t * 0.8 + phase) * delta * 0.25;
        if (arr[i * 3 + 1] > 3.6) arr[i * 3 + 1] = -3.6;
      }
      pos.needsUpdate = true;
      pts.rotation.y = t * 0.05;
    }
  });

  const ringDefs = [
    { radius: 1.9, tilt: [Math.PI / 2.4, 0.3, 0], color: TEAL },
    { radius: 2.5, tilt: [Math.PI / 1.9, -0.5, 0.4], color: NAVY },
    { radius: 3.1, tilt: [Math.PI / 1.5, 0.8, -0.3], color: GOLD },
  ];

  return (
    <group ref={root}>
      {/* Core orb */}
      <mesh ref={orb}>
        <icosahedronGeometry args={[0.85, 1]} />
        <meshStandardMaterial color={TEAL} emissive={TEAL} emissiveIntensity={0.25} roughness={0.25} metalness={0.4} flatShading />
      </mesh>
      <mesh scale={1.18}>
        <icosahedronGeometry args={[0.85, 1]} />
        <meshBasicMaterial color={TEAL} wireframe transparent opacity={0.18} />
      </mesh>

      {/* Electron rings */}
      {ringDefs.map((r, i) => (
        <group
          key={i}
          ref={(el) => { rings.current[i] = el; }}
          rotation={r.tilt as [number, number, number]}
        >
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[r.radius, 0.012, 8, 128]} />
            <meshBasicMaterial color={r.color} transparent opacity={0.5} />
          </mesh>
          <mesh position={[r.radius, 0, 0]}>
            <sphereGeometry args={[0.09, 16, 16]} />
            <meshStandardMaterial color={r.color} emissive={r.color} emissiveIntensity={0.8} />
          </mesh>
        </group>
      ))}

      {/* Rising spark field */}
      <points ref={sparks} geometry={sparkData.geometry} material={sparkData.material} />
    </group>
  );
}

export function SchoolScene({ className }: { className?: string }) {
  return (
    <div className={className ?? "h-44 w-full"} aria-hidden>
      <Canvas camera={{ position: [0, 0, 8.5], fov: 45 }} gl={{ antialias: true, alpha: true }} dpr={[1, 2]}>
        <ambientLight intensity={0.7} />
        <directionalLight position={[4, 6, 6]} intensity={1.1} color="#ffffff" />
        <pointLight position={[-4, -2, 3]} intensity={12} color={TEAL} />
        <ScholarAtom />
      </Canvas>
    </div>
  );
}
