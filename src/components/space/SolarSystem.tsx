"use client";

import { useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { experience } from "@/content/cv";
import { isUiTarget, space } from "@/lib/space";
import { sound } from "@/lib/sound";
import { atmosphereMaterial, glowTexture, planetMaterial, ringMaterial, type PlanetKind } from "./materials";
import { hoverProps, stopZ, useDragSpin } from "./shared";

/** Oldest job on the innermost orbit; the last orbit is open for "your mission". */
export const JOBS = [...experience].reverse();
const COUNT = JOBS.length + 1;

const WORLDS: { kind: PlanetKind; colors: [string, string, string]; rim: string; size: number; ring?: boolean }[] = [
  { kind: "rock", colors: ["#57534e", "#a8a29e", "#e7e5e4"], rim: "#a8a29e", size: 0.55 },
  { kind: "rock", colors: ["#7c2d12", "#f97316", "#fed7aa"], rim: "#fb923c", size: 0.7 },
  { kind: "earth", colors: ["#0c4a6e", "#0c4a6e", "#0c4a6e"], rim: "#38bdf8", size: 0.85 },
  { kind: "gas", colors: ["#78350f", "#fbbf24", "#fef3c7"], rim: "#fcd34d", size: 1.35, ring: true },
  { kind: "gas", colors: ["#1e3a8a", "#60a5fa", "#dbeafe"], rim: "#93c5fd", size: 1.15 },
];

const radius = (i: number) => 3.6 + i * 2.15;
const TILT = 0.42;

function Orbit({ i }: { i: number }) {
  const ghost = i === JOBS.length;
  const line = useMemo(() => {
    const r = radius(i);
    const pts = new THREE.EllipseCurve(0, 0, r, r).getPoints(160).map((p) => new THREE.Vector3(p.x, 0, p.y));
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    const m = ghost
      ? new THREE.LineDashedMaterial({ color: "#93c5fd", dashSize: 0.3, gapSize: 0.25, transparent: true, opacity: 0.5 })
      : new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.12 });
    const l = new THREE.LineLoop(g, m);
    if (ghost) l.computeLineDistances();
    return l;
  }, [i, ghost]);
  useFrame(() => {
    const m = line.material as THREE.LineBasicMaterial;
    const on = space.get().mission === i;
    const target = on ? 0.65 : ghost ? 0.5 : 0.12;
    m.opacity += (target - m.opacity) * 0.1;
    if (!ghost) m.color.set(on ? "#93c5fd" : "#ffffff");
  });
  return <primitive object={line} />;
}

function World({ i, angle0 }: { i: number; angle0: number }) {
  const pivot = useRef<THREE.Group>(null);
  const self = useRef<THREE.Group>(null);
  const reticle = useRef<THREE.Mesh>(null);
  const hovered = useRef(0);
  const ghost = i === JOBS.length;
  const w = WORLDS[i];
  const size = ghost ? 0.7 : w.size;
  const label = ghost ? "Your mission?" : `${JOBS[i].company.replace(", T2", "")} · ${JOBS[i].start}`;

  const mat = useMemo(
    () =>
      ghost
        ? null
        : planetMaterial({ kind: w.kind, colors: w.colors, rim: w.rim, seed: 2 + i * 1.7, lightPos: new THREE.Vector3(0, 0, stopZ("missions")) }),
    [ghost, w, i],
  );
  const ring = useMemo(() => {
    if (!w?.ring) return null;
    const m = ringMaterial("#f3dfa6", size * 1.4, size * 2.3, new THREE.Vector3(0, 0, stopZ("missions")));
    m.uniforms.uRadius.value = size;
    return m;
  }, [w, size]);

  const angle = useRef(angle0);

  useFrame((state, dt) => {
    const sys = state.scene.userData.system as { speed: number } | undefined;
    const speed = sys?.speed ?? 1;
    angle.current += (dt * 0.13 * speed) / (1 + i * 0.35);
    pivot.current?.position.set(Math.cos(angle.current) * radius(i), 0, Math.sin(angle.current) * radius(i));
    if (self.current) {
      self.current.rotation.y += dt * 0.4;
      if (ring) self.current.getWorldPosition(ring.uniforms.uCenter.value);
    }
    if (mat) {
      mat.uniforms.uTime.value = state.clock.elapsedTime;
      mat.uniforms.uGlow.value += (hovered.current - mat.uniforms.uGlow.value) * 0.15;
    }
    const on = space.get().mission === i;
    if (reticle.current) {
      reticle.current.lookAt(state.camera.position);
      const s = reticle.current.scale.x + ((on ? 1 : 0.01) - reticle.current.scale.x) * 0.12;
      reticle.current.scale.setScalar(s);
      reticle.current.rotateZ(state.clock.elapsedTime * 0.8);
    }
  });

  const select = (e: ThreeEvent<MouseEvent>) => {
    if (isUiTarget(e)) return;
    e.stopPropagation();
    if (space.get().mission !== i) {
      space.set({ mission: i });
      sound.lock(i);
    }
  };

  return (
    <group ref={pivot}>
      <group ref={self} onClick={select} {...hoverProps(label, (on) => (hovered.current = on ? 1 : 0))}>
        {ghost ? (
          <mesh>
            <icosahedronGeometry args={[size, 1]} />
            <meshBasicMaterial color="#93c5fd" wireframe transparent opacity={0.7} />
          </mesh>
        ) : (
          <mesh material={mat!}>
            <sphereGeometry args={[size, 96, 96]} />
          </mesh>
        )}
        {ring && (
          <mesh rotation={[Math.PI / 2.3, 0, 0.2]} material={ring}>
            <ringGeometry args={[size * 1.4, size * 2.3, 192, 1]} />
          </mesh>
        )}
        {/* Bigger invisible hit area, so small worlds are easy to click */}
        <mesh visible={false}>
          <sphereGeometry args={[Math.max(size * 1.6, 1.1), 12, 12]} />
        </mesh>
      </group>
      <mesh ref={reticle} scale={0.01}>
        <ringGeometry args={[size * 1.75, size * 1.85, 48, 1, 0, Math.PI * 1.6]} />
        <meshBasicMaterial color="#93c5fd" transparent opacity={0.95} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/**
 * Flight history as a living solar system. Click a world to lock on and read
 * its mission log; drag to tilt the system; scroll fast and the orbits speed up.
 */
export function SolarSystem() {
  const root = useRef<THREE.Group>(null);
  const sun = useMemo(
    () => planetMaterial({ kind: "sun", colors: ["#d9480f", "#ffae42", "#fff4c8"], seed: 4 }),
    [],
  );
  const corona = useMemo(() => atmosphereMaterial("#ffb347", 1.4, 1.8, undefined, 1.35, 1), []);
  const glow = useMemo(() => glowTexture("rgba(255,190,90,1)", "rgba(255,140,40,0)"), []);
  const lastY = useRef(0);
  const { spin, onPointerDown } = useDragSpin(() => sound.blip(500, 0.05));

  useFrame((state) => {
    const y = window.scrollY;
    const v = Math.abs(y - lastY.current);
    lastY.current = y;
    const sys = (state.scene.userData.system ??= { speed: 1 });
    // Scrolling fast spins the orbits up; they settle back when you stop.
    sys.speed += (1 + Math.min(v * 0.25, 12) - sys.speed) * 0.08;
    sun.uniforms.uTime.value = state.clock.elapsedTime;
    if (root.current) {
      root.current.rotation.y += spin.current.y * 0.6;
      root.current.rotation.x = Math.max(0.05, Math.min(1.1, root.current.rotation.x + spin.current.x));
      if (!spin.current.dragging) {
        spin.current.x *= 0.92;
        spin.current.y *= 0.92;
        root.current.rotation.x += (TILT - root.current.rotation.x) * 0.02;
      }
    }
  });

  return (
    <group position={[0, 0, stopZ("missions")]}>
      <group ref={root} rotation={[TILT, 0, 0]}>
        <mesh material={sun} onPointerDown={onPointerDown} {...hoverProps("Home · drag to tilt")}>
          <sphereGeometry args={[1.8, 64, 64]} />
        </mesh>
        <mesh material={corona} scale={1.35}>
          <sphereGeometry args={[1.8, 48, 48]} />
        </mesh>
        <sprite scale={[11, 11, 1]}>
          <spriteMaterial map={glow} blending={THREE.AdditiveBlending} depthWrite={false} transparent opacity={0.45} />
        </sprite>
        <pointLight color="#ffd9a0" intensity={60} distance={40} decay={1.4} />
        {Array.from({ length: COUNT }, (_, i) => (
          <group key={i}>
            <Orbit i={i} />
            <World i={i} angle0={i * 2.35 + 0.6} />
          </group>
        ))}
      </group>
    </group>
  );
}
