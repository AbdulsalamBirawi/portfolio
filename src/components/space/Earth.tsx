"use client";

import { useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { isUiTarget, space } from "@/lib/space";
import { sound } from "@/lib/sound";
import { atmosphereMaterial, cloudMaterial, planetMaterial } from "./materials";
import { applySpin, hoverProps, stopZ, useDragSpin } from "./shared";

const RINGS = 6;

/**
 * The "contact" stop: Earth, with a transmitter on its limb. Every
 * transmission (hovering a contact channel, or clicking Earth) sends a
 * signal ring out towards you.
 */
export function Earth() {
  const body = useRef<THREE.Group>(null);
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  const ages = useRef<number[]>(Array(RINGS).fill(99));
  const next = useRef(0);
  const lastPulse = useRef(space.get().pulse);
  const idle = useRef(0);
  const { spin, onPointerDown } = useDragSpin();

  const mat = useMemo(
    () => planetMaterial({ kind: "earth", colors: ["#0b3a6b", "#0b3a6b", "#0b3a6b"], rim: "#7dd3fc", seed: 11.3 }),
    [],
  );
  const atmo = useMemo(() => atmosphereMaterial("#4fa8ff", 2.2, 1.6, undefined, 1.06), []);
  const clouds = useMemo(() => cloudMaterial(7.7), []);
  const cloudShell = useRef<THREE.Mesh>(null);

  const emit = () => {
    ages.current[next.current] = 0;
    next.current = (next.current + 1) % RINGS;
  };

  useFrame((state, dt) => {
    mat.uniforms.uTime.value = state.clock.elapsedTime;
    clouds.uniforms.uTime.value = state.clock.elapsedTime;
    if (cloudShell.current) cloudShell.current.rotation.y += dt * 0.006;
    if (body.current) applySpin(body.current, spin.current, 0.0012, 0.4);
    const p = space.get().pulse;
    if (p !== lastPulse.current) {
      lastPulse.current = p;
      emit();
    }
    // A slow heartbeat even when nobody is transmitting.
    idle.current += dt;
    if (idle.current > 3.2) {
      idle.current = 0;
      emit();
    }
    rings.current.forEach((m, i) => {
      if (!m) return;
      const a = (ages.current[i] += dt);
      const k = Math.min(a / 2.6, 1);
      m.visible = k < 1;
      m.scale.setScalar(1 + k * 9);
      m.position.z = 5 + k * 6;
      (m.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.7;
    });
  });

  const transmit = (e: ThreeEvent<MouseEvent>) => {
    if (isUiTarget(e)) return;
    e.stopPropagation();
    space.set({ pulse: space.get().pulse + 1 });
    sound.transmit();
  };

  return (
    <group position={[0, 0, stopZ("contact")]}>
      <group ref={body} rotation={[0.4, 0, 0.2]}>
        <mesh material={mat} onPointerDown={onPointerDown} onClick={transmit} {...hoverProps("Click to transmit")}>
          <sphereGeometry args={[4.4, 160, 160]} />
        </mesh>
        <mesh ref={cloudShell} material={clouds} scale={1.012}>
          <sphereGeometry args={[4.4, 128, 128]} />
        </mesh>
      </group>
      <mesh material={atmo} scale={1.06}>
        <sphereGeometry args={[4.4, 64, 64]} />
      </mesh>
      {Array.from({ length: RINGS }, (_, i) => (
        <mesh key={i} ref={(m) => { rings.current[i] = m; }} visible={false}>
          <ringGeometry args={[0.5, 0.56, 64]} />
          <meshBasicMaterial color="#7dd3fc" transparent opacity={0} side={THREE.DoubleSide} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      ))}
    </group>
  );
}
