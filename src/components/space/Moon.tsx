"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { space } from "@/lib/space";
import { sound } from "@/lib/sound";
import { atmosphereMaterial, glowTexture, planetMaterial } from "./materials";
import { applySpin, hoverProps, stopZ, useDragSpin } from "./shared";
import { Dish, Satellite, mats } from "./parts";

const MOON_R = 11;
const MOON_Y = -15.5;
const FLEET = 14;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The teams fleet: satellites in formation, linked into one network. */
function Fleet() {
  const group = useRef<THREE.Group>(null);
  const sats = useMemo(
    () =>
      Array.from({ length: FLEET }, (_, i) => {
        const a = (i / FLEET) * Math.PI * 2;
        const r = 7.5 + (i % 3) * 1.4;
        return { a, r, y: Math.sin(i * 1.7) * 1.6 + 2.5, speed: 0.12 + (i % 4) * 0.02 };
      }),
    [],
  );
  const links = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(FLEET * 2 * 3), 3));
    return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: "#60a5fa", transparent: true, opacity: 0.35 }));
  }, []);
  const refs = useRef<(THREE.Group | null)[]>([]);

  useFrame((state) => {
    const h = space.get().hire;
    const show = 1 - smooth(0.35, 0.6, h);
    if (!group.current) return;
    group.current.visible = show > 0.01;
    group.current.position.y = (1 - show) * 10;
    const t = state.clock.elapsedTime;
    const pos = links.geometry.attributes.position as THREE.BufferAttribute;
    sats.forEach((s, i) => {
      const a = s.a + t * s.speed;
      const p = new THREE.Vector3(Math.cos(a) * s.r, s.y, Math.sin(a) * s.r);
      const g = refs.current[i];
      if (g) {
        g.position.copy(p);
        g.rotation.y = -a;
        g.scale.setScalar(Math.max(0.001, show * 0.7));
      }
      const n = sats[(i + 1) % FLEET];
      const an = n.a + t * n.speed;
      pos.setXYZ(i * 2, p.x, p.y, p.z);
      pos.setXYZ(i * 2 + 1, Math.cos(an) * n.r, n.y, Math.sin(an) * n.r);
    });
    pos.needsUpdate = true;
    (links.material as THREE.LineBasicMaterial).opacity = 0.35 * show;
  });

  return (
    <group ref={group} {...hoverProps("Teams · one network")}>
      <primitive object={links} />
      {sats.map((_, i) => (
        <group key={i} ref={(g) => { refs.current[i] = g; }}>
          <Satellite rotation={[0.2, Math.PI / 2, 0]} />
        </group>
      ))}
    </group>
  );
}

/* Lunar module: gold-foil descent stage on four sprung legs, faceted crew
   ascent stage with windows, hatch, antennas and a rendezvous dish. */
const BELL = [
  [0.1, 0],
  [0.13, -0.08],
  [0.2, -0.22],
  [0.3, -0.42],
].map(([r, y]) => new THREE.Vector2(r, y));

function LanderBody() {
  const m = mats();
  const bell = useMemo(() => new THREE.LatheGeometry(BELL, 32), []);
  return (
    <group>
      {/* Descent stage: octagonal box wrapped in foil, with dark equipment bays */}
      <mesh material={m.gold} rotation={[0, Math.PI / 8, 0]}>
        <cylinderGeometry args={[0.95, 0.95, 0.7, 8]} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} material={m.dark} rotation={[0, (i * Math.PI) / 2, 0]} position={[Math.sin((i * Math.PI) / 2) * 0.86, 0, Math.cos((i * Math.PI) / 2) * 0.86]}>
          <boxGeometry args={[0.55, 0.5, 0.06]} />
        </mesh>
      ))}
      <mesh material={m.dark} position={[0, -0.42, 0]}>
        <cylinderGeometry args={[0.32, 0.4, 0.14, 24]} />
      </mesh>
      <mesh geometry={bell} material={m.metal} position={[0, -0.48, 0]} />

      {/* Ascent stage */}
      <group position={[0, 0.72, 0]}>
        <mesh material={m.hull} rotation={[0, Math.PI / 6, 0]}>
          <cylinderGeometry args={[0.62, 0.72, 0.75, 6]} />
        </mesh>
        <mesh material={m.silver} position={[0, 0.05, -0.55]}>
          <boxGeometry args={[0.9, 0.55, 0.4]} />
        </mesh>
        <mesh material={m.dark} position={[0, 0.47, 0]}>
          <cylinderGeometry args={[0.24, 0.3, 0.18, 24]} />
        </mesh>
        <mesh material={m.metal} position={[0, 0.57, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.22, 0.03, 8, 32]} />
        </mesh>
        {[-0.22, 0.22].map((x) => (
          <mesh key={x} material={m.glass} position={[x, 0.12, 0.63]} rotation={[-0.2, x * 1.2, 0]}>
            <circleGeometry args={[0.12, 3]} />
          </mesh>
        ))}
        <mesh material={m.dark} position={[0, -0.2, 0.67]}>
          <boxGeometry args={[0.36, 0.38, 0.03]} />
        </mesh>
        <Dish r={0.24} position={[-0.6, 0.5, -0.2]} rotation={[0.3, 0, 0.9]} />
        <mesh material={m.metal} position={[0.45, 0.62, -0.25]} rotation={[0, 0, -0.25]}>
          <cylinderGeometry args={[0.01, 0.01, 0.6, 5]} />
        </mesh>
        {/* RCS quads */}
        {[0, 1, 2, 3].map((i) => {
          const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
          return (
            <mesh key={i} material={m.dark} position={[Math.sin(a) * 0.78, 0.1, Math.cos(a) * 0.78]} rotation={[0, a, 0]}>
              <boxGeometry args={[0.16, 0.16, 0.12]} />
            </mesh>
          );
        })}
      </group>

      {/* Legs: main strut, two braces, footpad */}
      {[0, 1, 2, 3].map((i) => {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        return (
          <group key={i} rotation={[0, a, 0]}>
            <mesh material={m.gold} position={[1.12, -0.42, 0]} rotation={[0, 0, 0.42]}>
              <cylinderGeometry args={[0.055, 0.045, 1.35, 10]} />
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={s} material={m.metal} position={[1.05, -0.62, s * 0.22]} rotation={[s * 0.5, 0, 1.15]}>
                <cylinderGeometry args={[0.02, 0.02, 0.85, 6]} />
              </mesh>
            ))}
            <mesh material={m.metal} position={[1.42, -1.07, 0]}>
              <cylinderGeometry args={[0.24, 0.16, 0.07, 20]} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/** The solo mission: one lander, descending on scroll, touching down on the moon. */
function Lander() {
  const root = useRef<THREE.Group>(null);
  const flame = useRef<THREE.Group>(null);
  const dust = useRef<THREE.Sprite>(null);
  const landed = useRef(false);
  const dustTex = useMemo(() => glowTexture("rgba(210,215,225,0.9)", "rgba(210,215,225,0)"), []);
  const surface = MOON_Y + MOON_R;

  useFrame((state) => {
    const h = space.get().hire;
    const k = smooth(0.45, 0.85, h); // 0 = high above, 1 = on the ground
    if (!root.current) return;
    root.current.visible = h > 0.4;
    root.current.position.y = surface + 0.9 + (1 - k) * 12;
    root.current.rotation.y = (1 - k) * 2.2;
    const burning = k > 0.02 && k < 0.995;
    if (flame.current) {
      flame.current.visible = burning;
      flame.current.scale.set(0.9 + Math.random() * 0.2, 0.7 + Math.random() * 0.6, 0.9 + Math.random() * 0.2);
    }
    if (dust.current) {
      const d = smooth(0.8, 1, k);
      dust.current.scale.set(2 + d * 7, 0.6 + d * 1.2, 1);
      (dust.current.material as THREE.SpriteMaterial).opacity = burning ? d * 0.8 : 0;
    }
    const now = k > 0.99;
    if (now && !landed.current) sound.touchdown();
    landed.current = now;
    state.scene.userData.landed = now;
  });

  return (
    <>
      <group ref={root} {...hoverProps("Solo mission · touchdown")}>
        <LanderBody />
        <group ref={flame} position={[0, -0.95, 0]}>
          <mesh rotation={[Math.PI, 0, 0]} position={[0, -0.55, 0]}>
            <coneGeometry args={[0.28, 1.3, 24, 1, true]} />
            <meshBasicMaterial color={[3, 1.6, 0.5]} toneMapped={false} transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
          <mesh rotation={[Math.PI, 0, 0]} position={[0, -0.3, 0]}>
            <coneGeometry args={[0.14, 0.7, 20, 1, true]} />
            <meshBasicMaterial color={[4, 4, 3.5]} toneMapped={false} transparent opacity={0.9} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
        </group>
        <pointLight color="#fbbf24" intensity={4} distance={6} position={[0, -1.2, 0]} />
      </group>
      <sprite ref={dust} position={[0, surface + 0.05, 0]}>
        <spriteMaterial map={dustTex} transparent depthWrite={false} opacity={0} />
      </sprite>
    </>
  );
}

/** The "hire" stop: the moon's horizon, with two ways to work together over it. */
export function Moon() {
  const moon = useRef<THREE.Mesh>(null);
  const { spin, onPointerDown } = useDragSpin();
  const mat = useMemo(
    () => planetMaterial({ kind: "rock", colors: ["#3f3f46", "#a1a1aa", "#e4e4e7"], rim: "#cbd5e1", seed: 5.5 }),
    [],
  );
  const atmo = useMemo(() => atmosphereMaterial("#cbd5e1", 3, 0.25, undefined, 1.03), []);

  useFrame(() => {
    if (moon.current) applySpin(moon.current, spin.current, 0.0004, 0.2);
  });

  return (
    <group position={[0, 0, stopZ("hire")]}>
      <mesh ref={moon} position={[0, MOON_Y, 0]} material={mat} onPointerDown={onPointerDown}>
        <sphereGeometry args={[MOON_R, 128, 128]} />
      </mesh>
      <mesh position={[0, MOON_Y, 0]} material={atmo} scale={1.03}>
        <sphereGeometry args={[MOON_R, 64, 64]} />
      </mesh>
      <group position={[0, MOON_Y + MOON_R, 0]}>
        <Fleet />
      </group>
      <Lander />
    </group>
  );
}
