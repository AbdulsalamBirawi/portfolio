"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { atmosphereMaterial, planetMaterial, ringMaterial } from "./materials";
import { applySpin, hoverProps, stopZ, useDragSpin } from "./shared";
import { sound } from "@/lib/sound";

/** The first thing you meet: a ringed gas giant with a moon. Drag it to spin. */
export function HeroPlanet() {
  const body = useRef<THREE.Group>(null);
  const moonPivot = useRef<THREE.Group>(null);
  const glow = useRef(0);
  const { spin, onPointerDown } = useDragSpin(() => sound.blip(700, 0.06));

  const mat = useMemo(
    () => planetMaterial({ kind: "gas", colors: ["#16285c", "#4f74b8", "#c9d8f5"], rim: "#7dd3fc", seed: 3.1 }),
    [],
  );
  const atmo = useMemo(() => atmosphereMaterial("#5b9cf5", 2.2, 1.3, undefined, 1.07), []);
  const ring = useMemo(() => {
    const m = ringMaterial("#dbe4ff", 6.2, 10.5);
    m.uniforms.uRadius.value = 4.6;
    return m;
  }, []);
  const moonMat = useMemo(
    () => planetMaterial({ kind: "rock", colors: ["#3a3d44", "#9aa0aa", "#e6e8ec"], rim: "#94a3b8", seed: 8 }),
    [],
  );

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    mat.uniforms.uTime.value = t;
    mat.uniforms.uGlow.value += (glow.current - mat.uniforms.uGlow.value) * 0.1;
    atmo.uniforms.uStrength.value = 1.3 + mat.uniforms.uGlow.value * 1.0;
    if (body.current) {
      applySpin(body.current, spin.current, 0.0015);
      body.current.parent?.getWorldPosition(ring.uniforms.uCenter.value);
    }
    moonMat.uniforms.uTime.value = t;
    if (moonPivot.current) moonPivot.current.rotation.y += dt * 0.25;
  });

  return (
    <group position={[0, 0, stopZ("top")]} rotation={[0.18, 0, -0.32]}>
      <group ref={body}>
        <mesh
          material={mat}
          onPointerDown={onPointerDown}
          {...hoverProps("Drag to spin", (on) => (glow.current = on ? 1 : 0))}
        >
          <sphereGeometry args={[4.6, 128, 128]} />
        </mesh>
      </group>
      {/* The ring sits outside the spinning body, so it never turns edge-on. */}
      <mesh rotation={[Math.PI / 2.6, 0.25, 0]} material={ring}>
        <ringGeometry args={[6.2, 10.5, 256, 1]} />
      </mesh>
      <mesh material={atmo} scale={1.07}>
        <sphereGeometry args={[4.6, 64, 64]} />
      </mesh>
      <group ref={moonPivot} rotation={[0.3, 0, 0.1]}>
        <mesh position={[13, 1, 0]} material={moonMat}>
          <sphereGeometry args={[0.9, 96, 96]} />
        </mesh>
      </group>
    </group>
  );
}
