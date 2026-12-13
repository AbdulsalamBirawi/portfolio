"use client";

import { useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import gsap from "gsap";
import { applySpin, hoverProps, stopZ, useDragSpin } from "./shared";
import { Dish, Module, SolarWing, Truss, mats } from "./parts";
import { isUiTarget } from "@/lib/space";
import { sound } from "@/lib/sound";

/* Crew capsule profile (radius, height): docking nose at 0, heat shield aft. */
const CAPSULE = [
  [0, 0],
  [0.22, 0],
  [0.26, 0.05],
  [0.3, 0.16],
  [0.62, 0.82],
  [0.7, 0.98],
  [0.72, 1.04],
  [0.6, 1.1],
  [0, 1.12],
].map(([r, y]) => new THREE.Vector2(r, y));

/** A crew capsule with service trunk; its docking nose is at the origin, facing -Z. */
function Capsule() {
  const m = mats();
  const shell = useMemo(() => new THREE.LatheGeometry(CAPSULE, 64), []);
  return (
    <group>
      <group rotation={[Math.PI / 2, 0, 0]}>
        <mesh geometry={shell} material={m.white} />
        {/* Windows */}
        {[0.5, -0.5].map((a) => (
          <mesh key={a} material={m.glass} position={[Math.sin(a) * 0.47, 0.5, Math.cos(a) * 0.47]} rotation={[-0.75, a, 0]}>
            <circleGeometry args={[0.07, 20]} />
          </mesh>
        ))}
        {/* Heat shield + trunk */}
        <mesh material={m.dark} position={[0, 1.13, 0]}>
          <cylinderGeometry args={[0.72, 0.72, 0.04, 64]} />
        </mesh>
        <mesh material={m.hull} position={[0, 1.55, 0]}>
          <cylinderGeometry args={[0.68, 0.7, 0.8, 64, 1, true]} />
        </mesh>
        <mesh material={m.solar} position={[0, 1.6, 0]}>
          <cylinderGeometry args={[0.695, 0.705, 0.5, 64, 1, true, 0, Math.PI]} />
        </mesh>
        {/* Docking ring */}
        <mesh material={m.metal} position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.22, 0.035, 10, 40]} />
        </mesh>
        {/* RCS quads */}
        {[0, 1, 2, 3].map((i) => {
          const a = (i / 4) * Math.PI * 2 + 0.4;
          return (
            <mesh key={i} material={m.dark} position={[Math.sin(a) * 0.52, 0.66, Math.cos(a) * 0.52]} rotation={[0, a, 0]}>
              <boxGeometry args={[0.1, 0.08, 0.05]} />
            </mesh>
          );
        })}
      </group>
      {/* Nose light */}
      <mesh position={[0, 0, -0.02]}>
        <sphereGeometry args={[0.05, 12, 12]} />
        <meshBasicMaterial color={[0.6, 1.6, 3]} toneMapped={false} />
      </mesh>
    </group>
  );
}

/**
 * The "about" stop: an orbital station. A spine of pressurised modules, a
 * spinning habitat ring with lit cabins, a truss carrying eight solar wings
 * and radiators. Click it and a crew capsule flies in and docks; drag it to
 * turn it around.
 */
export function Station() {
  const root = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Group>(null);
  const shuttle = useRef<THREE.Group>(null);
  const beacons = useRef<THREE.MeshBasicMaterial>(null);
  const strobe = useRef<THREE.MeshBasicMaterial>(null);
  const docking = useRef(false);
  const boost = useRef(0);
  const { spin, onPointerDown } = useDragSpin();
  const m = mats();

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (root.current) applySpin(root.current, spin.current, 0, 0.5);
    if (ring.current) ring.current.rotation.z += 0.003 + boost.current * 0.05;
    boost.current *= 0.97;
    if (beacons.current) beacons.current.opacity = Math.sin(t * 3) > 0.5 ? 1 : 0.05;
    if (strobe.current) strobe.current.opacity = t % 1.6 < 0.08 ? 1 : 0;
  });

  const dock = (e: ThreeEvent<MouseEvent>) => {
    if (isUiTarget(e) || docking.current || !shuttle.current) return;
    e.stopPropagation();
    docking.current = true;
    boost.current = 1;
    sound.quindar(true);
    const s = shuttle.current;
    gsap
      .timeline({
        onComplete: () => {
          sound.quindar(false);
          docking.current = false;
        },
      })
      .set(s, { visible: true })
      .fromTo(s.position, { x: 9, y: 5, z: 16 }, { x: 0, y: 0, z: 3.75, duration: 2.4, ease: "power2.inOut" })
      .fromTo(s.rotation, { y: -1.2, z: 0.6 }, { y: 0, z: 0, duration: 2.4, ease: "power2.inOut" }, 0)
      .call(() => sound.blip(1320, 0.14))
      .to(s.position, { z: 3.56, duration: 0.3, ease: "back.out(3)" })
      .to({}, { duration: 1.6 })
      .to(s.position, { x: -10, y: -4, z: 16, duration: 2.2, ease: "power2.in" })
      .set(s, { visible: false });
  };

  const wings: [number, number][] = [
    [-8.6, 1],
    [-6.2, 1],
    [6.2, 1],
    [8.6, 1],
    [-8.6, -1],
    [-6.2, -1],
    [6.2, -1],
    [8.6, -1],
  ];

  return (
    <group position={[0, 0, stopZ("about")]}>
      <group ref={root} rotation={[0.5, -1.05, 0.2]}>
        <group onPointerDown={onPointerDown} onClick={dock} {...hoverProps("Click to dock")}>
          {/* Spine of modules */}
          <Module r={0.8} len={2.2} position={[0, 0, 1.75]} />
          <mesh material={m.hull} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.95, 0.95, 1.1, 64]} />
          </mesh>
          <Module r={0.85} len={2.2} foil="silver" position={[0, 0, -1.75]} />
          <Module r={1.05} len={2.6} position={[0, 0, -4.35]} />
          {/* Docking port */}
          <mesh material={m.white} position={[0, 0, 3.2]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.32, 0.4, 0.4, 40]} />
          </mesh>
          <mesh material={m.metal} position={[0, 0, 3.42]}>
            <torusGeometry args={[0.24, 0.045, 12, 48]} />
          </mesh>
          <mesh position={[0, 0.42, 3.38]}>
            <sphereGeometry args={[0.04, 10, 10]} />
            <meshBasicMaterial color={[0.4, 3, 0.8]} toneMapped={false} />
          </mesh>

          {/* Habitat ring on four spokes */}
          <group ref={ring}>
            <mesh material={m.habitat}>
              <torusGeometry args={[3.7, 0.4, 48, 220]} />
            </mesh>
            {[0, 1, 2, 3].map((i) => (
              <group key={i} rotation={[0, 0, (i * Math.PI) / 2 + Math.PI / 4]}>
                <mesh material={m.hull} position={[0, 2.3, 0]}>
                  <cylinderGeometry args={[0.16, 0.16, 2.8, 24]} />
                </mesh>
                <mesh material={m.gold} position={[0, 3.1, 0]}>
                  <cylinderGeometry args={[0.24, 0.24, 0.35, 24]} />
                </mesh>
              </group>
            ))}
            {[-1, 1].map((s) => (
              <mesh key={s} material={m.metal} position={[0, 0, s * 0.3]}>
                <torusGeometry args={[3.7, 0.05, 8, 220]} />
              </mesh>
            ))}
          </group>

          {/* Main truss with solar wings and radiators */}
          <group position={[0, 0, -3.4]}>
            <Truss length={20} size={0.6} rod={0.035} />
            <mesh material={m.gold} position={[0, 0, 0]}>
              <boxGeometry args={[2.4, 0.7, 0.7]} />
            </mesh>
            {[-1, 1].map((s) => (
              <group key={s}>
                {/* Rotary joint */}
                <mesh material={m.dark} position={[s * 5, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.45, 0.45, 0.4, 32]} />
                </mesh>
                {/* Radiator stack */}
                {[0, 1, 2].map((k) => (
                  <mesh key={k} material={m.radiator} position={[s * 2.6, -1.6, -0.6 + k * 0.6]} rotation={[0, Math.PI / 2, 0]}>
                    <planeGeometry args={[0.5, 2.6]} />
                  </mesh>
                ))}
                <mesh material={m.metal} position={[s * 2.6, -0.4, 0]}>
                  <cylinderGeometry args={[0.03, 0.03, 0.8, 6]} />
                </mesh>
              </group>
            ))}
            {wings.map(([x, dir]) => (
              <group key={`${x}${dir}`} position={[x, dir * 0.32, 0]} rotation={[0, 0, (dir * Math.PI) / 2]}>
                <SolarWing length={5.6} width={1.7} panels={8} rotation={[Math.PI / 2 - 0.18, 0, 0]} />
              </group>
            ))}
          </group>

          {/* High-gain dish and antennas */}
          <Dish r={0.75} position={[0, 1.55, -4.6]} rotation={[-0.5, 0, 0.3]} />
          <mesh material={m.metal} position={[0.7, 1.1, -1.6]} rotation={[0, 0, -0.4]}>
            <cylinderGeometry args={[0.012, 0.012, 1.4, 5]} />
          </mesh>
          <mesh material={m.metal} position={[-0.6, -1.2, 1.2]} rotation={[0.3, 0, 0.5]}>
            <cylinderGeometry args={[0.012, 0.012, 1.2, 5]} />
          </mesh>

          {/* Navigation lights: red/green on the truss tips, white strobe aft */}
          <mesh position={[-10.1, 0, -3.4]}>
            <sphereGeometry args={[0.08, 12, 12]} />
            <meshBasicMaterial ref={beacons} color={[4, 0.4, 0.3]} toneMapped={false} transparent />
          </mesh>
          <mesh position={[10.1, 0, -3.4]}>
            <sphereGeometry args={[0.08, 12, 12]} />
            <meshBasicMaterial color={[0.3, 3.5, 0.6]} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0, -5.8]}>
            <sphereGeometry args={[0.07, 12, 12]} />
            <meshBasicMaterial ref={strobe} color={[5, 5, 5]} toneMapped={false} transparent />
          </mesh>
        </group>

        {/* Crew capsule, hidden until docking */}
        <group ref={shuttle} visible={false}>
          <Capsule />
        </group>
      </group>
    </group>
  );
}
