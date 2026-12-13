"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  blanketBack,
  foilBump,
  goldFoil,
  hullBump,
  hullMap,
  radiatorMap,
  silverFoil,
  solarBump,
  solarMap,
  windowsMap,
} from "./textures";

/*
 * Spacecraft building blocks shared by the station, shuttle, satellites and
 * lander: physically based materials over procedural maps, a lattice truss,
 * deployable solar wings, a parabolic dish and pressurised modules.
 */

let M: ReturnType<typeof makeMaterials> | null = null;
function makeMaterials() {
  const hull = new THREE.MeshStandardMaterial({
    map: hullMap(),
    bumpMap: hullBump(),
    bumpScale: 1.2,
    color: "#c9ced6",
    metalness: 0.3,
    roughness: 0.42,
  });
  const gold = new THREE.MeshStandardMaterial({
    map: goldFoil(),
    bumpMap: foilBump(),
    bumpScale: 2.5,
    color: "#ffe2a0",
    metalness: 1,
    roughness: 0.28,
  });
  const silver = new THREE.MeshStandardMaterial({
    map: silverFoil(),
    bumpMap: foilBump(),
    bumpScale: 2.5,
    metalness: 1,
    roughness: 0.25,
  });
  const solar = new THREE.MeshPhysicalMaterial({
    map: solarMap(),
    bumpMap: solarBump(),
    bumpScale: 0.8,
    metalness: 0.35,
    roughness: 0.22,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    emissive: "#0b1f5c",
    emissiveIntensity: 0.25,
  });
  const blanket = new THREE.MeshStandardMaterial({ map: blanketBack(), roughness: 0.85, metalness: 0 });
  const radiator = new THREE.MeshStandardMaterial({ map: radiatorMap(), roughness: 0.5, metalness: 0.05, side: THREE.DoubleSide });
  const metal = new THREE.MeshStandardMaterial({ color: "#9aa3ae", metalness: 0.95, roughness: 0.32 });
  const dark = new THREE.MeshStandardMaterial({ color: "#2a2f37", metalness: 0.7, roughness: 0.45 });
  const white = new THREE.MeshStandardMaterial({ color: "#d4d8de", metalness: 0.1, roughness: 0.5 });
  // The habitat torus wraps its maps around the ring: many panels along it,
  // and a row of cabin windows on both faces.
  const rep = (t: THREE.Texture, x: number, y: number, oy = 0) => {
    const c = t.clone();
    c.repeat.set(x, y);
    c.offset.y = oy;
    c.needsUpdate = true;
    return c;
  };
  const habitat = new THREE.MeshStandardMaterial({
    map: rep(hullMap(), 10, 1),
    bumpMap: rep(hullBump(), 10, 1),
    bumpScale: 1.2,
    color: "#c9ced6",
    metalness: 0.3,
    roughness: 0.42,
    emissive: "#ffffff",
    emissiveMap: rep(windowsMap(), 4, 2, 0),
    emissiveIntensity: 2.6,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: "#0b1220",
    metalness: 0.2,
    roughness: 0.05,
    clearcoat: 1,
    emissive: "#3b6fd8",
    emissiveIntensity: 0.25,
  });
  return { hull, gold, silver, solar, blanket, radiator, metal, dark, white, habitat, glass };
}
/** Shared spacecraft materials (created once, on first use). */
export function mats() {
  return (M ??= makeMaterials());
}

/* ------------------------------------------------------------------- Truss */
const trussCache = new Map<string, THREE.BufferGeometry>();
/** A square lattice truss along X: four longerons with zig-zag bracing. */
export function trussGeometry(length: number, size = 0.5, rod = 0.03) {
  const key = `${length}|${size}|${rod}`;
  const hit = trussCache.get(key);
  if (hit) return hit;
  const parts: THREE.BufferGeometry[] = [];
  const h = size / 2;
  const corners = [
    [h, h],
    [-h, h],
    [-h, -h],
    [h, -h],
  ];
  const rodBetween = (a: THREE.Vector3, b: THREE.Vector3, r: number) => {
    const len = a.distanceTo(b);
    const g = new THREE.CylinderGeometry(r, r, len, 6, 1, true);
    g.translate(0, len / 2, 0);
    const dir = b.clone().sub(a).normalize();
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
    g.translate(a.x, a.y, a.z);
    return g;
  };
  for (const [y, z] of corners) {
    parts.push(rodBetween(new THREE.Vector3(-length / 2, y, z), new THREE.Vector3(length / 2, y, z), rod * 1.4));
  }
  const bays = Math.max(1, Math.round(length / size));
  const step = length / bays;
  for (let i = 0; i < bays; i++) {
    const x0 = -length / 2 + i * step;
    const x1 = x0 + step;
    for (let c = 0; c < 4; c++) {
      const [y0, z0] = corners[c];
      const [y1, z1] = corners[(c + 1) % 4];
      // Frame ring and alternating diagonal on each face.
      parts.push(rodBetween(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x0, y1, z1), rod));
      const flip = (i + c) % 2 === 0;
      parts.push(
        rodBetween(
          new THREE.Vector3(flip ? x0 : x1, y0, z0),
          new THREE.Vector3(flip ? x1 : x0, y1, z1),
          rod * 0.8,
        ),
      );
    }
  }
  const merged = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  trussCache.set(key, merged);
  return merged;
}

export function Truss({ length, size = 0.5, rod = 0.03, ...props }: { length: number; size?: number; rod?: number } & React.ComponentProps<"group">) {
  const geo = useMemo(() => trussGeometry(length, size, rod), [length, size, rod]);
  return (
    <group {...props}>
      <mesh geometry={geo} material={mats().metal} />
    </group>
  );
}

/* ------------------------------------------------------------- Solar wing */
/**
 * A deployable solar array along +X from the origin: a blanket of cell
 * panels (blue cells on the front, kapton on the back) stretched along a
 * central mast, with a stowage box at the root.
 */
export function SolarWing({
  length = 5,
  width = 1.6,
  panels = 6,
  ...props
}: { length?: number; width?: number; panels?: number } & React.ComponentProps<"group">) {
  const m = mats();
  const pl = (length - 0.3) / panels;
  return (
    <group {...props}>
      {/* Mast */}
      <mesh material={m.metal} position={[length / 2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.035, 0.035, length, 8]} />
      </mesh>
      {/* Stowage boxes */}
      <mesh material={m.dark} position={[0.12, 0, 0]}>
        <boxGeometry args={[0.24, 0.16, width + 0.1]} />
      </mesh>
      <mesh material={m.dark} position={[length, 0, 0]}>
        <boxGeometry args={[0.12, 0.08, width + 0.06]} />
      </mesh>
      {Array.from({ length: panels }, (_, i) => (
        <group key={i} position={[0.3 + pl * (i + 0.5), 0, 0]}>
          <mesh material={m.solar} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
            <planeGeometry args={[width, pl - 0.025]} />
          </mesh>
          <mesh material={m.blanket} rotation={[Math.PI / 2, 0, Math.PI / 2]} position={[0, -0.004, 0]}>
            <planeGeometry args={[width, pl - 0.025]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------- Dish */
const dishCache = new Map<number, THREE.LatheGeometry>();
function dishGeometry(r: number) {
  const hit = dishCache.get(r);
  if (hit) return hit;
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 24; i++) {
    const x = (i / 24) * r;
    pts.push(new THREE.Vector2(x, (x * x) / (r * 1.6)));
  }
  const g = new THREE.LatheGeometry(pts, 64);
  dishCache.set(r, g);
  return g;
}
/** A parabolic high-gain antenna opening along +Y, with feed horn on struts. */
export function Dish({ r = 0.8, ...props }: { r?: number } & React.ComponentProps<"group">) {
  const m = mats();
  const geo = useMemo(() => dishGeometry(r), [r]);
  const feed = r * 0.75;
  return (
    <group {...props}>
      <mesh geometry={geo}>
        <meshStandardMaterial color="#f4f5f7" metalness={0.3} roughness={0.35} side={THREE.DoubleSide} />
      </mesh>
      {[0, 1, 2].map((i) => {
        const a = (i / 3) * Math.PI * 2;
        const base = new THREE.Vector3(Math.cos(a) * r * 0.92, (r * r * 0.85) / (r * 1.6), Math.sin(a) * r * 0.92);
        const top = new THREE.Vector3(0, feed, 0);
        const mid = base.clone().add(top).multiplyScalar(0.5);
        const len = base.distanceTo(top);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(base).normalize());
        return (
          <mesh key={i} material={m.metal} position={mid} quaternion={q}>
            <cylinderGeometry args={[0.012, 0.012, len, 5]} />
          </mesh>
        );
      })}
      <mesh material={m.gold} position={[0, feed, 0]}>
        <cylinderGeometry args={[0.06, 0.09, 0.14, 16]} />
      </mesh>
      <mesh material={m.metal} position={[0, -0.25, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 0.5, 10]} />
      </mesh>
    </group>
  );
}

/* ----------------------------------------------------------------- Module */
/**
 * A pressurised module along Z: panelled hull, structural ribs, a band of
 * foil insulation and berthing rings at both ends.
 */
export function Module({
  r = 0.9,
  len = 2.4,
  foil = "gold",
  ...props
}: { r?: number; len?: number; foil?: "gold" | "silver" | "none" } & React.ComponentProps<"group">) {
  const m = mats();
  return (
    <group {...props}>
      <mesh material={m.hull} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[r, r, len, 64, 1, true]} />
      </mesh>
      {foil !== "none" && (
        <mesh material={foil === "gold" ? m.gold : m.silver} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, len * 0.18]}>
          <cylinderGeometry args={[r * 1.015, r * 1.015, len * 0.28, 64, 1, true]} />
        </mesh>
      )}
      {[-0.5, -0.17, 0.5].map((k) => (
        <mesh key={k} material={m.metal} position={[0, 0, len * k]}>
          <torusGeometry args={[r * 1.01, 0.035, 8, 64]} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <group key={s} position={[0, 0, (s * len) / 2]}>
          <mesh material={m.white} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, s * 0.12]}>
            <cylinderGeometry args={[r * 0.55, r * 0.96, 0.24, 48]} />
          </mesh>
          <mesh material={m.metal} position={[0, 0, s * 0.26]}>
            <torusGeometry args={[r * 0.5, 0.05, 10, 48]} />
          </mesh>
        </group>
      ))}
      {/* Handrails */}
      {[0.6, 2.2, 3.8].map((a) => (
        <mesh key={a} material={m.metal} position={[Math.cos(a) * r * 1.06, Math.sin(a) * r * 1.06, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.015, 0.015, len * 0.7, 5]} />
        </mesh>
      ))}
    </group>
  );
}

/* --------------------------------------------------------------- Satellite */
/** A small comms satellite: foil-wrapped bus, two solar wings, a dish. */
export function Satellite(props: React.ComponentProps<"group">) {
  const m = mats();
  return (
    <group {...props}>
      <mesh material={m.gold}>
        <boxGeometry args={[0.6, 0.6, 0.8]} />
      </mesh>
      <mesh material={m.white} position={[0, 0.34, 0]}>
        <boxGeometry args={[0.62, 0.06, 0.82]} />
      </mesh>
      <SolarWing length={1.6} width={0.5} panels={3} position={[0.3, 0, 0]} />
      <SolarWing length={1.6} width={0.5} panels={3} position={[-0.3, 0, 0]} rotation={[0, Math.PI, 0]} />
      <Dish r={0.32} position={[0, 0.3, 0.55]} rotation={[0.9, 0, 0]} />
      <mesh material={m.metal} position={[0.15, -0.55, -0.2]}>
        <cylinderGeometry args={[0.012, 0.012, 0.6, 5]} />
      </mesh>
    </group>
  );
}
