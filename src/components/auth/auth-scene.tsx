"use client";

/* eslint-disable react-hooks/immutability -- R3F animation loop mutates GPU uniforms and buffers every frame by design */

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

const POINT_COUNT = 1400;

function pseudoRandom(index: number) {
  const value = Math.sin(index * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

const dustVertexShader = /* glsl */ `
  attribute vec3 aSeed;

  uniform float uTime;
  uniform float uHalfWidth;
  uniform float uHalfHeight;
  uniform float uPixelRatio;
  uniform float uOpacity;
  uniform vec2 uPointer;

  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    float phase = aSeed.x * 6.2831853;
    float driftSpeed = 0.025 + aSeed.x * 0.08;
    float ny = fract(position.y * 0.5 + 0.5 + uTime * driftSpeed + aSeed.y * 0.37) - 0.5;
    float sway = sin(uTime * 0.3 + phase + position.x * 2.2) * 0.05;

    // Bias particles toward the edges so the copy stays clear.
    float edgeBias = sign(position.x) * pow(abs(position.x), 0.7);
    vec2 world = vec2(edgeBias * uHalfWidth * 1.04 + sway * uHalfWidth * 0.32, ny * uHalfHeight * 2.1);

    float twinkleSpeed = 0.55 + aSeed.y * 1.7;
    float twinkle = 0.5 + 0.5 * sin(uTime * twinkleSpeed + phase);

    vec2 pointerDelta = world - uPointer;
    float pull = exp(-dot(pointerDelta, pointerDelta) * 0.045);

    float depth = sin(uTime * 0.35 + phase) * 0.5 + aSeed.z * 0.9 - 0.45;
    vec4 viewPosition = modelViewMatrix * vec4(vec3(world.x, world.y, depth), 1.0);

    float pointSize = (0.85 + aSeed.z * 1.4 + pull * 1.3) * uPixelRatio * (16.0 / -viewPosition.z);
    gl_PointSize = pointSize;
    gl_Position = projectionMatrix * viewPosition;

    vAlpha = (0.05 + twinkle * 0.11 + pull * 0.3) * uOpacity;

    vec3 teal = vec3(0.36, 0.82, 0.78);
    vec3 brand = vec3(0.16, 0.68, 0.6);
    vec3 mist = vec3(0.85, 0.93, 0.97);
    vec3 color = mix(teal, brand, aSeed.x);
    color = mix(color, mist, step(0.86, aSeed.y));
    vColor = color * (0.55 + twinkle * 0.45 + pull * 0.5);
  }
`;

const dustFragmentShader = /* glsl */ `
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    float distanceFromCenter = length(gl_PointCoord - 0.5);
    float alpha = (1.0 - smoothstep(0.06, 0.5, distanceFromCenter)) * vAlpha;
    if (alpha < 0.012) discard;
    gl_FragColor = vec4(vColor, alpha);
  }
`;

function DustField() {
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uHalfWidth: { value: 8 },
      uHalfHeight: { value: 5 },
      uPixelRatio: { value: 1 },
      uOpacity: { value: 0.85 },
      uPointer: { value: new THREE.Vector2(0, 0) },
    }),
    []
  );

  const { geometry, material } = useMemo(() => {
    const positions = new Float32Array(POINT_COUNT * 3);
    const seeds = new Float32Array(POINT_COUNT * 3);

    for (let index = 0; index < POINT_COUNT; index += 1) {
      positions[index * 3] = pseudoRandom(index * 3 + 1) * 2 - 1;
      positions[index * 3 + 1] = pseudoRandom(index * 3 + 2) * 2 - 1;
      positions[index * 3 + 2] = 0;
      seeds[index * 3] = pseudoRandom(index * 3 + 4);
      seeds[index * 3 + 1] = pseudoRandom(index * 3 + 5);
      seeds[index * 3 + 2] = pseudoRandom(index * 3 + 6);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 3));
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 12);

    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: dustVertexShader,
      fragmentShader: dustFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    return { geometry, material };
  }, [uniforms]);

  const smoothPointer = useRef(new THREE.Vector2(0, 0));
  const targetPointer = useRef(new THREE.Vector2());
  const ndc = useRef(new THREE.Vector3());
  const direction = useRef(new THREE.Vector3());

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material]
  );

  useFrame((state, delta) => {
    uniforms.uTime.value += delta;

    ndc.current.set(state.pointer.x, state.pointer.y, 0.5).unproject(state.camera);
    direction.current.copy(ndc.current).sub(state.camera.position).normalize();
    const distance = -state.camera.position.z / direction.current.z;
    targetPointer.current.set(
      state.camera.position.x + direction.current.x * distance,
      state.camera.position.y + direction.current.y * distance
    );
    smoothPointer.current.lerp(targetPointer.current, 1 - Math.exp(-delta * 5));
    uniforms.uPointer.value.copy(smoothPointer.current);

    uniforms.uHalfWidth.value = state.viewport.width * 0.52;
    uniforms.uHalfHeight.value = state.viewport.height * 0.55;
    uniforms.uPixelRatio.value = state.gl.getPixelRatio();
  });

  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

function WireframeOrb() {
  const viewport = useThree((state) => state.viewport);
  const group = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    const time = state.clock.getElapsedTime();
    if (group.current) {
      group.current.rotation.y += delta * 0.12;
      group.current.rotation.x = Math.sin(time * 0.18) * 0.25;
    }
    if (ring.current) {
      ring.current.rotation.z += delta * 0.2;
      ring.current.rotation.x = 1.2 + Math.sin(time * 0.15) * 0.08;
    }
  });

  const radius = viewport.height * 0.24;

  return (
    <group
      ref={group}
      position={[viewport.width * 0.26, viewport.height * 0.06, -1]}
    >
      <mesh>
        <icosahedronGeometry args={[radius, 1]} />
        <meshBasicMaterial
          color="#7fe0d8"
          wireframe
          transparent
          opacity={0.14}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh>
        <icosahedronGeometry args={[radius * 0.55, 0]} />
        <meshBasicMaterial
          color="#159a91"
          wireframe
          transparent
          opacity={0.1}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={ring} rotation={[1.2, 0.3, 0]}>
        <ringGeometry args={[radius * 1.45, radius * 1.5, 128]} />
        <meshBasicMaterial
          color="#eef7f3"
          transparent
          opacity={0.16}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

const ringConfigs = [
  { x: -0.3, y: 0.32, radius: 0.15, tilt: 0.5, speed: 0.05, opacity: 0.11, color: "#52d98b" },
  { x: 0.38, y: -0.28, radius: 0.2, tilt: -0.3, speed: -0.045, opacity: 0.09, color: "#7fe0d8" },
  { x: 0.08, y: -0.38, radius: 0.11, tilt: 0.9, speed: 0.065, opacity: 0.09, color: "#eef7f3" },
  { x: -0.42, y: -0.16, radius: 0.18, tilt: -0.6, speed: -0.055, opacity: 0.08, color: "#7fe0d8" },
  { x: 0.46, y: 0.28, radius: 0.13, tilt: 0.2, speed: 0.05, opacity: 0.09, color: "#52d98b" },
] as const;

function FocusRings() {
  const viewport = useThree((state) => state.viewport);
  const refs = useRef<(THREE.Mesh | null)[]>([]);

  useFrame((state, delta) => {
    const time = state.clock.getElapsedTime();
    refs.current.forEach((mesh, index) => {
      if (!mesh) return;
      mesh.rotation.z += delta * ringConfigs[index].speed;
      const breathe = 1 + Math.sin(time * 0.28 + index * 1.4) * 0.05;
      mesh.scale.setScalar(breathe);
    });
  });

  return (
    <group>
      {ringConfigs.map((ring, index) => {
        const radius = viewport.height * ring.radius;
        const thickness = viewport.height * 0.0035;
        return (
          <group
            key={index}
            position={[viewport.width * ring.x, viewport.height * ring.y, 0]}
            rotation={[0, 0, ring.tilt]}
          >
            <mesh
              ref={(el) => {
                refs.current[index] = el;
              }}
            >
              <ringGeometry args={[radius - thickness, radius + thickness, 160]} />
              <meshBasicMaterial
                color={ring.color}
                transparent
                opacity={ring.opacity}
                side={THREE.DoubleSide}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

export function AuthScene() {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
      <Canvas
        camera={{ position: [0, 0, 14], fov: 40 }}
        gl={{ alpha: true, antialias: false }}
        dpr={[1, 1.5]}
        frameloop={reducedMotion ? "never" : "always"}
      >
        <FocusRings />
        <WireframeOrb />
        <DustField />
      </Canvas>
    </div>
  );
}
