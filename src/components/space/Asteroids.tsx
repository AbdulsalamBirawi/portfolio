"use client";

import { useMemo, useRef } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { stack } from "@/content/cv";
import { isUiTarget } from "@/lib/space";
import { sound } from "@/lib/sound";
import { SimplexNoise } from "three/examples/jsm/math/SimplexNoise.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { hoverProps, stopZ } from "./shared";

const SKILLS = stack.flatMap((g) => g.items.map((name) => ({ name, core: g.label !== "Familiar", group: g.label })));

/*
 * A high-detail asteroid: a finely subdivided sphere, squashed into a potato
 * shape, roughened with multi-octave noise and pocked with craters. Vertex
 * colours carry darker regolith in the hollows and brighter fresh rock on
 * ridges, so the rocks read even under flat lighting.
 */
const noise = new SimplexNoise();
function rockGeometry(seed: number, detail: number) {
  // Weld the icosphere's duplicate vertices so normals come out smooth.
  const ico = new THREE.IcosahedronGeometry(1, detail);
  ico.deleteAttribute("normal");
  ico.deleteAttribute("uv");
  const g = mergeVertices(ico);
  ico.dispose();
  const p = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(p.count * 3);
  const v = new THREE.Vector3();
  const rand = (n: number) => {
    const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const stretch = new THREE.Vector3(1 + rand(1) * 0.5, 0.75 + rand(2) * 0.3, 0.8 + rand(3) * 0.35);
  const craters = Array.from({ length: 22 }, (_, k) => ({
    c: new THREE.Vector3(rand(k * 3 + 10) - 0.5, rand(k * 3 + 11) - 0.5, rand(k * 3 + 12) - 0.5).normalize(),
    r: k < 5 ? 0.25 + rand(k + 40) * 0.3 : 0.06 + rand(k + 40) * 0.12,
  }));
  const o = seed * 13.37;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let h = 0;
    let amp = 0.28;
    let f = 1.1;
    for (let k = 0; k < 6; k++) {
      h += noise.noise3d(v.x * f + o, v.y * f + o, v.z * f + o) * amp;
      amp *= 0.4;
      f *= 2.15;
    }
    for (const cr of craters) {
      const d = v.distanceTo(cr.c) / cr.r;
      if (d < 1) h -= (1 - d * d) * cr.r * 0.45;
      else if (d < 1.35) h += Math.sin(((d - 1) / 0.35) * Math.PI) * cr.r * 0.08;
    }
    const grit = noise.noise3d(v.x * 14 + o, v.y * 14, v.z * 14);
    h += grit * 0.012;
    const shade = THREE.MathUtils.clamp(0.55 + h * 1.6 + grit * 0.14 + noise.noise3d(v.x * 3 + o, v.y * 3, v.z * 3) * 0.12, 0.18, 1);
    col.set([shade * 0.94, shade * 0.9, shade * 0.86], i * 3);
    v.multiply(stretch).multiplyScalar(1 + h);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

type Rock = {
  home: THREE.Vector3;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  spin: THREE.Vector3;
  size: number;
};

/**
 * The "stack" stop: an asteroid field, one rock per skill on the CV. Swipe
 * the cursor through it to scatter rocks; hover one to name the skill; click
 * to send it tumbling.
 */
export function Asteroids() {
  const z0 = stopZ("stack");
  const { camera, pointer } = useThree();
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  const geos = useMemo(() => SKILLS.map((s, i) => rockGeometry(i + 1, s.core ? 5 : 4)), []);
  const coreMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#a39a8e", vertexColors: true, roughness: 0.92, metalness: 0.05 }),
    [],
  );
  const familiarMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#6f6a66", vertexColors: true, roughness: 1, metalness: 0 }),
    [],
  );
  const hot = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#b9c6d8", vertexColors: true, roughness: 0.7, emissive: "#3b82f6", emissiveIntensity: 0.55 }),
    [],
  );
  const hovered = useRef(-1);

  // Spread rocks in a wide elliptical band that frames the content.
  const rocks = useMemo<Rock[]>(
    () =>
      SKILLS.map((s, i) => {
        const a = (i / SKILLS.length) * Math.PI * 2 + Math.sin(i * 3.1) * 0.2;
        const r = 1 + Math.sin(i * 7.7) * 0.12;
        const home = new THREE.Vector3(Math.cos(a) * 15 * r, Math.sin(a) * 8.5 * r, Math.sin(i * 5.3) * 4);
        return {
          home,
          pos: home.clone(),
          vel: new THREE.Vector3(),
          rot: new THREE.Euler(i, i * 2, i * 3),
          spin: new THREE.Vector3(0.003 + (i % 5) * 0.001, 0.004, 0.002),
          size: s.core ? 0.75 + (i % 3) * 0.15 : 0.5 + (i % 3) * 0.1,
        };
      }),
    [],
  );

  const ray = useMemo(() => new THREE.Raycaster(), []);
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), -z0), [z0]);
  const hit = useMemo(() => new THREE.Vector3(), []);
  const lastHit = useMemo(() => new THREE.Vector3(), []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    // Where the cursor meets the field's plane, in local space.
    ray.setFromCamera(pointer, camera);
    const has = !!ray.ray.intersectPlane(plane, hit);
    // Only a fast swipe scatters the field; a slow approach lets you hover.
    const swipe = has ? Math.min(hit.distanceTo(lastHit) / 0.6, 1.5) : 0;
    if (has) lastHit.copy(hit);
    rocks.forEach((r, i) => {
      if (has && swipe > 0.25 && hovered.current !== i) {
        const dx = r.pos.x - hit.x;
        const dy = r.pos.y - hit.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 16) {
          const f = (1 - d2 / 16) * 0.05 * swipe;
          r.vel.x += dx * f;
          r.vel.y += dy * f;
        }
      }
      // Spring home, with a gentle drift.
      r.vel.x += (r.home.x + Math.sin(t * 0.3 + i) * 0.4 - r.pos.x) * 0.006;
      r.vel.y += (r.home.y + Math.cos(t * 0.25 + i) * 0.4 - r.pos.y) * 0.006;
      r.vel.z += (r.home.z - r.pos.z) * 0.006;
      r.vel.multiplyScalar(0.92);
      r.pos.add(r.vel);
      r.rot.x += r.spin.x;
      r.rot.y += r.spin.y;
      r.rot.z += r.spin.z;
      r.spin.multiplyScalar(0.995).clampLength(0.002, 1);
      const m = meshes.current[i];
      if (m) {
        m.position.copy(r.pos);
        m.rotation.copy(r.rot);
        const s = r.size * (hovered.current === i ? 1.35 : 1);
        m.scale.setScalar(m.scale.x + (s - m.scale.x) * 0.2);
        m.material = hovered.current === i ? hot : SKILLS[i].core ? coreMat : familiarMat;
      }
    });
  });

  const kick = (i: number) => (e: ThreeEvent<MouseEvent>) => {
    if (isUiTarget(e)) return;
    e.stopPropagation();
    const r = rocks[i];
    r.spin.set(0.15, 0.2, 0.1);
    r.vel.add(new THREE.Vector3((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, 0.6));
    sound.blip(300 + (i % 8) * 90, 0.08);
  };

  return (
    <group position={[0, 0, z0]}>
      {SKILLS.map((s, i) => (
        <mesh
          key={s.name}
          ref={(m) => {
            meshes.current[i] = m;
          }}
          geometry={geos[i]}
          material={s.core ? coreMat : familiarMat}
          onClick={kick(i)}
          {...hoverProps(`${s.name} · ${s.group}`, (on) => {
            if (on) hovered.current = i;
            else if (hovered.current === i) hovered.current = -1;
          })}
        />
      ))}
    </group>
  );
}
