"use client";

/* eslint-disable react-hooks/immutability -- R3F animation loop mutates scene objects every frame by design */

import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

const NAVY = "#172b4d";
const TEAL = "#159a91";
const VIOLET = "#7c6cf0";

const BALLOTS = 10;
const RADIUS = 2.6;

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
  g.addColorStop(0.4, "rgba(255,255,255,0.45)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

/** Ballot slips orbiting a glowing core while vote sparks spiral upward. */
function BallotConstellation() {
  const root = useRef<THREE.Group>(null);
  const ballots = useRef<(THREE.Group | null)[]>([]);
  const core = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Mesh>(null);
  const sparks = useRef<THREE.Points>(null);

  const sparkField = useMemo(() => {
    const count = 140;
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const a = rand(i, 1) * Math.PI * 2;
      const r = rand(i, 2) * 3.4;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = rand(i, 3) * 6 - 2.5;
      positions[i * 3 + 2] = Math.sin(a) * r;
      seeds[i] = 0.3 + rand(i, 4) * 0.9;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      size: 0.12,
      map: dotTexture(),
      color: "#9fe8e2",
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return { geometry, material, seeds };
  }, []);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    const g = root.current;
    if (!g) return;

    g.rotation.y = t * 0.14;
    g.position.y = Math.sin(t * 0.45) * 0.15;

    if (core.current) core.current.rotation.y = t * 0.4;
    if (halo.current) {
      halo.current.rotation.z = t * 0.6;
      halo.current.rotation.x = Math.PI / 2.4 + Math.sin(t * 0.3) * 0.15;
    }

    ballots.current.forEach((b, i) => {
      if (!b) return;
      const a = (i / BALLOTS) * Math.PI * 2 + t * 0.22;
      const bob = Math.sin(t * 1.4 + i * 1.7) * 0.35;
      b.position.set(Math.cos(a) * RADIUS, bob, Math.sin(a) * RADIUS * 0.62);
      b.rotation.y = -a + Math.PI / 2;
      b.rotation.z = Math.sin(t * 1.1 + i) * 0.25;
      b.rotation.x = Math.cos(t * 0.9 + i * 0.8) * 0.2;
    });

    const pts = sparks.current;
    if (pts) {
      const pos = sparkField.geometry.attributes.position as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      for (let i = 0; i < sparkField.seeds.length; i++) {
        arr[i * 3 + 1] += sparkField.seeds[i] * delta * 1.4;
        arr[i * 3] += Math.sin(t + i) * delta * 0.3;
        if (arr[i * 3 + 1] > 3.2) arr[i * 3 + 1] = -2.8;
      }
      pos.needsUpdate = true;
    }
  });

  return (
    <group ref={root}>
      {/* Core */}
      <mesh ref={core}>
        <icosahedronGeometry args={[0.7, 1]} />
        <meshStandardMaterial color={VIOLET} emissive={VIOLET} emissiveIntensity={0.3} roughness={0.2} metalness={0.5} flatShading />
      </mesh>
      <mesh ref={halo} rotation={[Math.PI / 2.4, 0, 0]}>
        <torusGeometry args={[1.35, 0.015, 8, 96]} />
        <meshBasicMaterial color={TEAL} transparent opacity={0.55} />
      </mesh>

      {/* Ballot slips on orbit */}
      {Array.from({ length: BALLOTS }, (_, i) => (
        <group key={i} ref={(el) => { ballots.current[i] = el; }}>
          <mesh>
            <boxGeometry args={[0.34, 0.46, 0.035]} />
            <meshStandardMaterial
              color={i % 3 === 0 ? TEAL : NAVY}
              emissive={i % 3 === 0 ? TEAL : NAVY}
              emissiveIntensity={0.18}
              roughness={0.4}
              metalness={0.2}
            />
          </mesh>
          {/* Ballot check mark */}
          <mesh position={[0, 0.02, 0.025]} rotation={[0, 0, -Math.PI / 4]}>
            <boxGeometry args={[0.03, 0.2, 0.01]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.9} />
          </mesh>
          <mesh position={[0.055, -0.045, 0.025]} rotation={[0, 0, Math.PI / 4]}>
            <boxGeometry args={[0.03, 0.24, 0.01]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.9} />
          </mesh>
        </group>
      ))}

      {/* Rising vote sparks */}
      <points ref={sparks} geometry={sparkField.geometry} material={sparkField.material} />
    </group>
  );
}

export function VotingScene({ className }: { className?: string }) {
  return (
    <div className={className ?? "h-44 w-full"} aria-hidden>
      <Canvas camera={{ position: [0, 0.4, 8], fov: 45 }} gl={{ antialias: true, alpha: true }} dpr={[1, 2]}>
        <ambientLight intensity={0.7} />
        <directionalLight position={[4, 6, 6]} intensity={1.1} />
        <pointLight position={[-4, -1, 3]} intensity={12} color={VIOLET} />
        <pointLight position={[3, 2, -2]} intensity={8} color={TEAL} />
        <BallotConstellation />
      </Canvas>
    </div>
  );
}
