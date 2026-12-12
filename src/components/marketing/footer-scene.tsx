"use client";

/* eslint-disable react-hooks/immutability -- R3F animation loop mutates GPU uniforms and buffers every frame by design */

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

const POINT_COUNT = 1600;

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
    float driftSpeed = 0.03 + aSeed.x * 0.09;
    float ny = fract(position.y * 0.5 + 0.5 + uTime * driftSpeed + aSeed.y * 0.37) - 0.5;
    float sway = sin(uTime * 0.35 + phase + position.x * 2.6) * 0.045;

    // Bias particles toward the edges so the center stays clear for the footer copy.
    float edgeBias = sign(position.x) * pow(abs(position.x), 0.72);
    vec2 world = vec2(edgeBias * uHalfWidth * 1.06 + sway * uHalfWidth * 0.35, ny * uHalfHeight * 2.0);

    float twinkleSpeed = 0.6 + aSeed.y * 1.8;
    float twinkle = 0.5 + 0.5 * sin(uTime * twinkleSpeed + phase);

    vec2 pointerDelta = world - uPointer;
    float pull = exp(-dot(pointerDelta, pointerDelta) * 0.05);

    float depth = sin(uTime * 0.4 + phase) * 0.5 + aSeed.z * 0.9 - 0.45;
    vec4 viewPosition = modelViewMatrix * vec4(vec3(world.x, world.y, depth), 1.0);

    float pointSize = (0.9 + aSeed.z * 1.5 + pull * 1.4) * uPixelRatio * (16.0 / -viewPosition.z);
    gl_PointSize = pointSize;
    gl_Position = projectionMatrix * viewPosition;

    vAlpha = (0.05 + twinkle * 0.11 + pull * 0.34) * uOpacity;

    vec3 teal = vec3(0.42, 0.78, 0.76);
    vec3 green = vec3(0.36, 0.84, 0.56);
    vec3 mist = vec3(0.82, 0.9, 0.88);
    vec3 color = mix(teal, green, aSeed.x);
    color = mix(color, mist, step(0.84, aSeed.y));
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
      uOpacity: { value: 0.9 },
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

    uniforms.uHalfWidth.value = state.viewport.width * 0.56;
    uniforms.uHalfHeight.value = state.viewport.height * 0.52;
    uniforms.uPixelRatio.value = state.gl.getPixelRatio();
  });

  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

const glowVertexShader = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const glowFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv - 0.5;
    float d = length(p) * 2.0;
    float breathe = sin(d * 7.0 - uTime * 0.5) * 0.5 + 0.5;
    float alpha = pow(smoothstep(1.0, 0.0, d), 2.2);
    alpha *= 0.7 + breathe * 0.3;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(uColor, alpha * uOpacity);
  }
`;

function AuroraGlow() {
  const viewport = useThree((state) => state.viewport);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uColor: { value: new THREE.Color("#0d3b2e") },
      uOpacity: { value: 0.5 },
    }),
    []
  );
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: glowVertexShader,
        fragmentShader: glowFragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [uniforms]
  );

  useEffect(() => () => material.dispose(), [material]);

  useFrame((state, delta) => {
    uniforms.uTime.value += delta;
  });

  const size = viewport.height * 0.95;

  return (
    <group position={[-viewport.width * 0.18, viewport.height * 0.12, 0]}>
      <mesh material={material}>
        <planeGeometry args={[size, size]} />
      </mesh>
      <mesh material={material} position={[viewport.width * 0.42, -viewport.height * 0.3, 0]}>
        <planeGeometry args={[size * 0.8, size * 0.8]} />
      </mesh>
    </group>
  );
}

const ringConfigs = [
  { x: -0.26, y: 0.26, radius: 0.16, tilt: 0.5, speed: 0.05, opacity: 0.1, color: "#52d98b" },
  { x: 0.34, y: -0.3, radius: 0.22, tilt: -0.3, speed: -0.04, opacity: 0.08, color: "#7fe0d8" },
  { x: 0.1, y: -0.36, radius: 0.12, tilt: 0.9, speed: 0.07, opacity: 0.09, color: "#eef7f3" },
  { x: -0.4, y: -0.14, radius: 0.19, tilt: -0.6, speed: -0.06, opacity: 0.07, color: "#7fe0d8" },
  { x: 0.44, y: 0.3, radius: 0.14, tilt: 0.2, speed: 0.045, opacity: 0.08, color: "#52d98b" },
] as const;

function FocusRings() {
  const viewport = useThree((state) => state.viewport);
  const refs = useRef<(THREE.Mesh | null)[]>([]);

  useFrame((state, delta) => {
    const time = state.clock.getElapsedTime();
    refs.current.forEach((mesh, index) => {
      if (!mesh) return;
      mesh.rotation.z += delta * ringConfigs[index].speed;
      const breathe = 1 + Math.sin(time * 0.3 + index * 1.4) * 0.05;
      mesh.scale.setScalar(breathe);
    });
  });

  return (
    <group>
      {ringConfigs.map((ring, index) => {
        const radius = viewport.height * ring.radius;
        const thickness = viewport.height * 0.004;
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

export function FooterScene() {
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
        <AuroraGlow />
        <FocusRings />
        <DustField />
      </Canvas>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_95%_85%_at_50%_50%,rgba(5,8,7,0.72)_0%,rgba(5,8,7,0.4)_36%,rgba(5,8,7,0.1)_60%,transparent_78%)]" />
    </div>
  );
}
