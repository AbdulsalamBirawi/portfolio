"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { awards, languages, references, volunteering, education } from "@/content/cv";
import { GAP, STOPS, stopZ } from "./shared";
import { SUN_DIR } from "./materials";
import { HeroPlanet } from "./HeroPlanet";
import { Station } from "./Station";
import { SolarSystem } from "./SolarSystem";
import { Moon } from "./Moon";
import { Asteroids } from "./Asteroids";
import { Constellation } from "./Constellation";
import { Earth } from "./Earth";
import { Bloom, EffectComposer, Noise, Vignette } from "@react-three/postprocessing";
import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";

const FOV = 45;
const DEPTH = (STOPS.length - 1) * GAP;

/** Credential labels, in the same order the Deck section lists them. */
const CREDENTIALS = [
  `Education · ${education.school}`,
  ...awards.map((a) => `Recognition · ${a.title}`),
  `Languages · ${languages.map((l) => l.name).join(", ")}`,
  `Volunteering · ${volunteering.role}`,
  ...references.map((r) => `Reference · ${r.name}`),
];

/* ------------------------------------------------------------ Camera rig */

/**
 * The camera flies from stop to stop. Each stop is anchored to its section:
 * when a section's middle reaches the middle of the viewport, the camera is
 * parked at that section's object. In between, it eases through open space.
 */
function CameraRig() {
  const { camera, size, pointer } = useThree();
  // Two keyframes per stop: [scroll position, stop index]. Between a stop's
  // own pair the camera holds still; between stops it flies.
  const keys = useRef<[number, number][]>([]);
  const target = useMemo(() => new THREE.Vector3(), []);
  const a = useMemo(() => new THREE.Vector3(), []);
  const b = useMemo(() => new THREE.Vector3(), []);
  const reduced = useRef(false);
  const velocity = useRef(0);
  const lastZ = useRef(0);

  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const measure = () => {
      const vh = window.innerHeight;
      let prev = 0;
      const out: [number, number][] = [];
      STOPS.forEach((s, i) => {
        const el = document.getElementById(s.id);
        if (!el) return;
        const r = el.getBoundingClientRect();
        const top = r.top + window.scrollY;
        const fit = Math.min(r.height, vh);
        // Parked from "section fills the screen" until "section starts to leave".
        const arrive = i === 0 ? 0 : Math.max(prev, top + fit / 2 - vh / 2);
        const leave = Math.max(arrive, top + r.height - fit / 2 - vh / 2);
        out.push([arrive, i], [leave, i]);
        prev = leave;
      });
      keys.current = out;
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(document.body);
    ScrollTrigger.addEventListener("refresh", measure);
    window.addEventListener("load", measure);
    return () => {
      ro.disconnect();
      ScrollTrigger.removeEventListener("refresh", measure);
      window.removeEventListener("load", measure);
    };
  }, []);

  const place = (i: number, out: THREE.Vector3) => {
    const s = STOPS[i];
    const aspect = size.width / size.height;
    const wide = aspect > 1.05;
    const dist = wide ? s.dist : s.dist * 1.45;
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * dist;
    const x = wide ? -s.side * half * aspect * 0.42 : 0;
    const y = wide ? s.y : s.y - half * 0.28;
    return out.set(x, y, stopZ(s.id) + dist);
  };

  useFrame((state, dt) => {
    const y = window.scrollY;
    const ks = keys.current;
    if (ks.length < 2) return;
    let j = 0;
    while (j < ks.length - 2 && y >= ks[j + 1][0]) j++;
    const span = Math.max(1, ks[j + 1][0] - ks[j][0]);
    const raw = Math.min(1, Math.max(0, (y - ks[j][0]) / span));
    // Ease out of one stop and into the next.
    const k = raw * raw * (3 - 2 * raw);
    place(ks[j][1], a);
    place(ks[j + 1][1], b);
    target.lerpVectors(a, b, k);
    // A little hand-held drift that follows the pointer.
    target.x += pointer.x * 0.9;
    target.y += pointer.y * 0.55;

    const f = reduced.current ? 1 : 1 - Math.exp(-dt * 4.5);
    camera.position.lerp(target, f);
    camera.lookAt(camera.position.x - pointer.x * 0.6, camera.position.y - pointer.y * 0.4, camera.position.z - 30);

    const v = (lastZ.current - camera.position.z) / Math.max(dt, 0.001);
    lastZ.current = camera.position.z;
    velocity.current += (v - velocity.current) * 0.1;
    state.scene.userData.warp = Math.min(Math.abs(velocity.current) / 40, 1);
  });

  return null;
}

/* ------------------------------------------------------------ Starfield */

const STAR_VERT = /* glsl */ `
attribute float aSize; attribute float aPhase; attribute vec3 aColor;
uniform float uTime; uniform float uPixel;
varying float vAlpha; varying vec3 vColor;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float tw = 0.65 + 0.35*sin(uTime*1.7 + aPhase);
  gl_PointSize = aSize * uPixel * tw * (60.0 / -mv.z);
  vAlpha = tw; vColor = aColor;
}`;
const STAR_FRAG = /* glsl */ `
varying float vAlpha; varying vec3 vColor;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(vColor, a*a*vAlpha);
}`;

function Stars({ count = 5000 }) {
  const { gl } = useThree();
  const [geo, mat] = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const phase = new Float32Array(count);
    const col = new Float32Array(count * 3);
    const tints = [new THREE.Color("#ffffff"), new THREE.Color("#bfdbfe"), new THREE.Color("#fde68a"), new THREE.Color("#c7d2fe")];
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 260;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 170;
      pos[i * 3 + 2] = 60 - Math.random() * (DEPTH + 200);
      size[i] = Math.random() < 0.06 ? 2.6 + Math.random() * 2 : 0.6 + Math.random() * 1.3;
      phase[i] = Math.random() * 6.28;
      const c = tints[Math.random() < 0.7 ? 0 : 1 + Math.floor(Math.random() * 3)];
      col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    g.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
    g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    const m = new THREE.ShaderMaterial({
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      uniforms: { uTime: { value: 0 }, uPixel: { value: gl.getPixelRatio() } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return [g, m];
  }, [count, gl]);
  useFrame((s) => (mat.uniforms.uTime.value = s.clock.elapsedTime));
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}

/* Warp streaks: stretch along the flight path when the camera moves fast. */
function Warp({ count = 500 }) {
  const [geo, mat] = useMemo(() => {
    const pos = new Float32Array(count * 6);
    const end = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 70;
      const y = (Math.random() - 0.5) * 44;
      const z = 40 - Math.random() * (DEPTH + 80);
      pos.set([x, y, z, x, y, z], i * 6);
      end.set([0, 1], i * 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aEnd", new THREE.BufferAttribute(end, 1));
    const m = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        attribute float aEnd; uniform float uStretch; varying float vEnd;
        void main(){ vec3 p = position; p.z += aEnd * uStretch; vEnd = aEnd;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uAlpha; varying float vEnd;
        void main(){ gl_FragColor = vec4(0.75,0.85,1.0, uAlpha * (1.0 - vEnd)); }`,
      uniforms: { uStretch: { value: 0 }, uAlpha: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return [g, m];
  }, [count]);
  useFrame((s) => {
    const w = (s.scene.userData.warp as number) ?? 0;
    mat.uniforms.uStretch.value += (w * 9 - mat.uniforms.uStretch.value) * 0.15;
    mat.uniforms.uAlpha.value += (w * 0.55 - mat.uniforms.uAlpha.value) * 0.15;
  });
  return <lineSegments geometry={geo} material={mat} frustumCulled={false} />;
}

/*
 * The deep sky: an inside-out sphere that travels with the camera, painted in
 * the shader with domain-warped nebula clouds, dark dust lanes, a dense band
 * of faint Milky Way stars and scattered pinpoints. It turns slowly as you fly
 * deeper, so every stop sits against a different part of the sky.
 */
const SKY_FRAG = /* glsl */ `
  varying vec3 vDir;
  uniform float uTurn;
  vec3 mod289(vec3 x){ return x - floor(x * (1.0/289.0)) * 289.0; }
  vec4 mod289(vec4 x){ return x - floor(x * (1.0/289.0)) * 289.0; }
  vec4 permute(vec4 x){ return mod289(((x*34.0)+10.0)*x); }
  vec4 taylorInvSqrt(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }
  float snoise(vec3 v){
    const vec2 C = vec2(1.0/6.0, 1.0/3.0); const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy)); vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz); vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy); vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx; vec3 x2 = x0 - i2 + C.yyy; vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857; vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z); vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy; vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy); vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0)*2.0 + 1.0; vec4 s1 = floor(b1)*2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy; vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
    vec3 p0 = vec3(a0.xy,h.x); vec3 p1 = vec3(a0.zw,h.y); vec3 p2 = vec3(a1.xy,h.z); vec3 p3 = vec3(a1.zw,h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.5 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0); m = m * m;
    return 105.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
  }
  float fbm(vec3 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 6; i++){ v += a * snoise(p); p = p * 2.03 + 7.1; a *= 0.5; } return v; }
  float fbm3(vec3 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 3; i++){ v += a * snoise(p); p = p * 2.03 + 3.7; a *= 0.5; } return v; }
  float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float stars(vec3 d, float scale, float thresh){
    vec3 c = floor(d * scale);
    float h = hash(c);
    if (h < thresh) return 0.0;
    vec3 f = fract(d * scale) - 0.5;
    return smoothstep(0.35, 0.0, length(f)) * (h - thresh) / (1.0 - thresh);
  }
  void main(){
    vec3 d = normalize(vDir);
    float c = cos(uTurn), s = sin(uTurn);
    d = vec3(c * d.x - s * d.z, d.y, s * d.x + c * d.z);
    // Galactic band: a tilted great circle.
    vec3 gN = normalize(vec3(0.25, 1.0, 0.35));
    float band = exp(-pow(dot(d, gN) / 0.22, 2.0));
    vec3 w = vec3(fbm3(d * 2.0), fbm3(d * 2.0 + 5.3), fbm3(d * 2.0 + 9.1));
    float neb = fbm(d * 1.6 + w * 1.1);
    float neb2 = fbm(d * 3.4 - w * 0.8 + 3.0);
    float dust = smoothstep(0.0, 0.5, fbm(d * 4.0 + w * 2.0 + 11.0));
    vec3 col = vec3(0.004, 0.006, 0.014);
    // Coloured gas: blue-violet and teal, with warmer cores.
    vec3 gasA = vec3(0.10, 0.16, 0.42);
    vec3 gasB = vec3(0.30, 0.10, 0.40);
    vec3 gasC = vec3(0.05, 0.28, 0.34);
    float m1 = smoothstep(0.1, 0.75, neb);
    float m2 = smoothstep(0.2, 0.8, neb2);
    col += mix(gasA, gasB, smoothstep(-0.3, 0.4, w.x)) * m1 * 0.11;
    col += gasC * m2 * m1 * 0.08;
    col += vec3(0.5, 0.25, 0.12) * pow(max(neb - 0.45, 0.0), 2.0) * 0.4;
    // The Milky Way: unresolved starlight, broken up by dust.
    float milky = band * (0.6 + 0.4 * fbm3(d * 6.0));
    col += vec3(0.16, 0.15, 0.2) * milky * 0.35 * (1.0 - dust * 0.85);
    col *= 1.0 - dust * 0.55 * band;
    // Faint resolved stars, denser in the band.
    float st = stars(d, 520.0, 0.985 - band * 0.012) + stars(d, 260.0, 0.993) * 1.6;
    col += vec3(0.85, 0.9, 1.0) * st * 0.7;
    gl_FragColor = vec4(col, 1.0);
  }
`;
function Sky() {
  const { gl, scene } = useThree();
  // Paint the sky once into a cube map, then show it as the scene background:
  // full detail, no per-frame cost. Flying deeper just turns it.
  useEffect(() => {
    const size = window.innerWidth < 768 ? 512 : 1024;
    const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false });
    rt.texture.colorSpace = THREE.LinearSRGBColorSpace;
    const mat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: SKY_FRAG,
      uniforms: { uTurn: { value: 0 } },
      side: THREE.BackSide,
      depthWrite: false,
      toneMapped: false,
    });
    const bake = new THREE.Scene();
    const geo = new THREE.SphereGeometry(10, 64, 32);
    bake.add(new THREE.Mesh(geo, mat));
    const cam = new THREE.CubeCamera(0.1, 100, rt);
    const prevTone = gl.toneMapping;
    gl.toneMapping = THREE.NoToneMapping;
    cam.update(gl, bake);
    gl.toneMapping = prevTone;
    geo.dispose();
    mat.dispose();
    const prev = scene.background;
    scene.background = rt.texture;
    return () => {
      scene.background = prev;
      rt.dispose();
    };
  }, [gl, scene]);
  useFrame(({ camera, scene }) => {
    scene.backgroundRotation.set(0, camera.position.z * 0.0025, 0);
  });
  return null;
}

/** Only draw a stop's objects when the camera is anywhere near them. */
function Near({ id, children }: { id: (typeof STOPS)[number]["id"]; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const z = stopZ(id);
  useFrame(({ camera }) => {
    if (ref.current) ref.current.visible = Math.abs(camera.position.z - z) < GAP * 1.15;
  });
  return <group ref={ref}>{children}</group>;
}

export default function Scene() {
  // Start sharp; step resolution down if the device cannot hold the frame rate.
  const [dpr, setDpr] = useState(2);
  return (
    <Canvas
      className="!fixed inset-0 !h-dvh !w-full"
      style={{ pointerEvents: "none" }}
      eventSource={typeof document !== "undefined" ? document.body : undefined}
      eventPrefix="client"
      dpr={[1, dpr]}
      camera={{ fov: FOV, near: 0.1, far: 1200, position: [0, 0, 16] }}
      gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
      }}
      aria-hidden="true"
    >
      <ambientLight intensity={0.12} />
      {/* A generated light studio (no downloads) for metal and glass reflections:
          a warm sun panel, cool earthshine from below, a faint rim from behind. */}
      <Environment resolution={256} frames={1} environmentIntensity={0.45}>
        <Lightformer form="rect" intensity={6} color="#fff1dc" position={[-10, 5, 4]} scale={[8, 8, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#5b8fd8" position={[0, -10, 2]} rotation={[Math.PI / 2, 0, 0]} scale={[20, 20, 1]} />
        <Lightformer form="ring" intensity={1.5} color="#c7d7ff" position={[8, 3, -8]} scale={4} />
        <Lightformer form="rect" intensity={0.6} color="#ffffff" position={[6, 8, 6]} scale={[3, 10, 1]} />
      </Environment>
      <directionalLight position={SUN_DIR.clone().multiplyScalar(50)} intensity={1.6} color="#fff4e0" />
      <PerformanceMonitor onChange={({ factor }) => setDpr(Math.round((1 + factor) * 4) / 4)} flipflops={3} onFallback={() => setDpr(1)} />
      <CameraRig />
      <Stars />
      <Warp />
      <Sky />
      <Suspense fallback={null}>
        <Near id="top">
          <HeroPlanet />
        </Near>
        <Near id="about">
          <Station />
        </Near>
        <Near id="missions">
          <SolarSystem />
        </Near>
        <Near id="hire">
          <Moon />
        </Near>
        <Near id="stack">
          <Asteroids />
        </Near>
        <Near id="credentials">
          <Constellation labels={CREDENTIALS} />
        </Near>
        <Near id="contact">
          <Earth />
        </Near>
      </Suspense>
      <EffectComposer multisampling={4}>
        <Bloom mipmapBlur intensity={0.9} luminanceThreshold={0.9} luminanceSmoothing={0.2} radius={0.75} />
        <Noise premultiply opacity={0.35} />
        <Vignette eskil={false} offset={0.28} darkness={0.72} />
      </EffectComposer>
    </Canvas>
  );
}
