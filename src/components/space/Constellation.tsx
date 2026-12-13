"use client";

import { useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { isUiTarget, space } from "@/lib/space";
import { sound } from "@/lib/sound";
import { glowTexture } from "./materials";
import { applySpin, hoverProps, stopZ, useDragSpin } from "./shared";

/** Star positions in 3D, so the figure changes shape as it turns. */
export const STAR_POS: [number, number, number][] = [
  [-6, -2.5, 1],
  [-3, 3, -2],
  [0, 0, 2.5],
  [1.5, 4.5, -1],
  [4, -1.5, -2.5],
  [6.5, 3, 1.5],
  [7.5, -3.5, 0],
];
const LINKS: [number, number][] = [
  [0, 1],
  [1, 2],
  [2, 0],
  [1, 3],
  [3, 2],
  [2, 4],
  [4, 5],
  [4, 6],
];

function Star({ i, label }: { i: number; label: string }) {
  const sprite = useRef<THREE.Sprite>(null);
  const hovered = useRef(0);
  const tex = useMemo(() => glowTexture("rgba(220,235,255,1)", "rgba(96,165,250,0)"), []);

  useFrame((state) => {
    const on = space.get().star === i;
    const t = state.clock.elapsedTime;
    const target = (on ? 3.4 : 1.5) + hovered.current * 0.8 + Math.sin(t * 2 + i) * 0.15;
    const s = sprite.current;
    if (s) s.scale.setScalar(s.scale.x + (target - s.scale.x) * 0.12);
  });

  const pick = (e: ThreeEvent<MouseEvent>) => {
    if (isUiTarget(e)) return;
    e.stopPropagation();
    if (space.get().star !== i) {
      space.set({ star: i });
      sound.lock(i);
    }
  };

  return (
    <group position={STAR_POS[i]} onClick={pick} {...hoverProps(label, (on) => (hovered.current = on ? 1 : 0))}>
      <sprite ref={sprite} scale={1.5}>
        <spriteMaterial map={tex} blending={THREE.AdditiveBlending} depthWrite={false} transparent />
      </sprite>
      <mesh>
        <sphereGeometry args={[0.12, 12, 12]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      <mesh visible={false}>
        <sphereGeometry args={[0.9, 8, 8]} />
      </mesh>
    </group>
  );
}

/** The "credentials" stop: a constellation you can turn in your hands. */
export function Constellation({ labels }: { labels: string[] }) {
  const root = useRef<THREE.Group>(null);
  const { spin, onPointerDown } = useDragSpin();
  const lines = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pts = LINKS.flatMap(([a, b]) => [...STAR_POS[a], ...STAR_POS[b]]);
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pts), 3));
    const colors = new Float32Array(LINKS.length * 6).fill(0.4);
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9 }));
  }, []);
  const drawn = useRef(0);

  useFrame((state) => {
    if (root.current) applySpin(root.current, spin.current, 0.0015, 0.7);
    // Lines touching the selected star light up.
    const sel = space.get().star;
    const col = lines.geometry.attributes.color as THREE.BufferAttribute;
    LINKS.forEach(([a, b], k) => {
      const on = a === sel || b === sel;
      const [r, g, bl] = on ? [0.58, 0.77, 0.99] : [0.3, 0.33, 0.4];
      for (let v = 0; v < 2; v++) col.setXYZ(k * 2 + v, r, g, bl);
    });
    col.needsUpdate = true;
    // Lines trace themselves in as the camera arrives.
    const near = Math.abs(state.camera.position.z - (stopZ("credentials") + 30)) < 30;
    drawn.current += ((near ? 1 : 0) - drawn.current) * 0.03;
    lines.geometry.setDrawRange(0, Math.floor(drawn.current * LINKS.length) * 2);
  });

  return (
    <group position={[-0.75, 0, stopZ("credentials")]}>
      <group ref={root} onPointerDown={onPointerDown}>
        <primitive object={lines} />
        {labels.map((l, i) => (
          <Star key={i} i={i} label={l} />
        ))}
      </group>
    </group>
  );
}
