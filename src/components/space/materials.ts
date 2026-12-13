import * as THREE from "three";

/* ----------------------------------------------------------------------------
 * Noise. 3D simplex noise (Ashima Arts / Stefan Gustavson, MIT), fbm,
 * domain warping and a Worley (cellular) field for craters.
 * ------------------------------------------------------------------------- */
const NOISE = /* glsl */ `
vec3 mod289(vec3 x){ return x - floor(x * (1.0/289.0)) * 289.0; }
vec4 mod289(vec4 x){ return x - floor(x * (1.0/289.0)) * 289.0; }
vec4 permute(vec4 x){ return mod289(((x*34.0)+10.0)*x); }
vec4 taylorInvSqrt(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
          + i.y + vec4(0.0, i1.y, i2.y, 1.0))
          + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.5 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 105.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}
float fbm(vec3 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 6; i++){ v += a * snoise(p); p = p * 2.02 + 17.1; a *= 0.5; } return v; }
float fbm3(vec3 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 3; i++){ v += a * snoise(p); p = p * 2.03 + 11.7; a *= 0.5; } return v; }
float ridged(vec3 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ v += a * (1.0 - abs(snoise(p))); p *= 2.05; a *= 0.5; } return v; }
vec3 hash3(vec3 p){
  p = vec3(dot(p, vec3(127.1,311.7,74.7)), dot(p, vec3(269.5,183.3,246.1)), dot(p, vec3(113.5,271.9,124.6)));
  return fract(sin(p) * 43758.5453123);
}
/* Crater profile from the nearest cell point: bowl, raised rim, soft falloff. */
float craters(vec3 p){
  vec3 i = floor(p), f = fract(p);
  float h = 0.0;
  for (int x = -1; x <= 1; x++)
  for (int y = -1; y <= 1; y++)
  for (int z = -1; z <= 1; z++){
    vec3 g = vec3(float(x), float(y), float(z));
    vec3 o = hash3(i + g);
    float r = 0.18 + 0.3 * o.x;                 // crater radius
    if (o.y < 0.35) continue;                  // not every cell has one
    float d = length(g + o - f) / r;
    float bowl = d < 1.0 ? (d*d - 1.0) * 0.9 : 0.0;
    float rim = exp(-pow((d - 1.0) * 3.2, 2.0)) * 0.35;
    h = min(h, bowl) + rim * (1.0 - step(1.6, d));
  }
  return h;
}
`;

/* Shared lighting in the object's own space: rotation-safe bump mapping. */
const VERT = /* glsl */ `
uniform vec3 uLight;
uniform vec3 uLightPos;
uniform float uPoint;
varying vec3 vObj;
varying vec3 vL;
varying vec3 vV;
void main(){
  vObj = position;
  vec4 w = modelMatrix * vec4(position, 1.0);
  mat3 it = transpose(mat3(modelMatrix));
  vec3 Lw = uPoint > 0.5 ? uLightPos - w.xyz : uLight;
  vL = it * Lw;
  vV = it * (cameraPosition - w.xyz);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const HEAD = /* glsl */ `
uniform float uTime;
uniform float uSeed;
uniform float uGlow;
uniform float uBump;
uniform vec3 uColA;
uniform vec3 uColB;
uniform vec3 uColC;
uniform vec3 uRim;
varying vec3 vObj;
varying vec3 vL;
varying vec3 vV;
${NOISE}
`;

/* Each kind supplies H(p) (height) and SURFACE(p, N, L, V) -> colour. */
const KINDS = {
  rock: /* glsl */ `
    float H(vec3 p){
      vec3 s = p + uSeed;
      return 0.35 * fbm(s * 3.0) + 0.55 * craters(s * 3.2) + 0.3 * craters(s * 7.5 + 3.1) + 0.12 * craters(s * 16.0 + 7.0);
    }
    float bumpMask(vec3 p){ return 1.0; }
    vec3 albedo(vec3 p, float h){
      vec3 s = p + uSeed;
      float maria = smoothstep(0.05, 0.35, fbm3(s * 1.3));      // dark basalt plains
      vec3 col = mix(uColB, uColA, maria * 0.8);
      col *= 0.85 + 0.3 * fbm(s * 9.0);
      col = mix(col, uColC, smoothstep(0.15, 0.4, h) * 0.5);    // bright fresh rims
      col *= 0.8 + 0.4 * smoothstep(-0.9, 0.2, h);               // dark crater floors
      return col;
    }
  `,
  gas: /* glsl */ `
    float H(vec3 p){ return 0.15 * fbm3(p * vec3(2.0, 12.0, 2.0) + uSeed); }
    float bumpMask(vec3 p){ return 1.0; }
    vec3 albedo(vec3 p, float h){
      vec3 s = p + uSeed;
      float t = uTime * 0.015;
      vec3 q = vec3(fbm3(s * 2.0 + t), fbm3(s * 2.0 + 5.2 - t), 0.0);
      float lat = p.y + 0.09 * fbm(vec3(p.x * 3.0, p.y * 10.0, p.z * 3.0) + q * 2.5 + s);
      float bands = 0.55 * (sin(lat * 19.0) * 0.5 + 0.5) + 0.3 * (sin(lat * 47.0 + 1.3) * 0.5 + 0.5) + 0.15 * (sin(lat * 113.0) * 0.5 + 0.5);
      float fine = fbm(vec3(lat * 60.0, p.x * 0.8, p.z * 0.8) + q * 1.5 + s);
      vec3 col = mix(uColA, uColB, smoothstep(0.2, 0.8, bands));
      col = mix(col, uColC, smoothstep(0.1, 0.75, fine) * 0.4 * smoothstep(0.35, 0.9, bands));
      col *= 0.9 + 0.2 * fine;
      // A great storm, swirling, at a fixed latitude.
      vec2 spot = vec2(atan(p.z, p.x) - 1.2, (p.y + 0.28) * 2.2);
      float d = length(spot * vec2(1.0, 1.7));
      float storm = smoothstep(0.32, 0.0, d + 0.06 * fbm3(s * 9.0 + t * 4.0));
      col = mix(col, uColA * 1.15 + vec3(0.12, 0.02, 0.0), storm * 0.85);
      return col;
    }
  `,
  earth: /* glsl */ `
    float continent(vec3 p){
      vec3 s = p + uSeed;
      vec3 w = vec3(fbm3(s * 1.4), fbm3(s * 1.4 + 4.0), fbm3(s * 1.4 + 9.0));
      return fbm(s * 1.5 + w * 0.9) - 0.14;
    }
    // Continents are expensive noise: computed once per pixel in bumpMask and
    // reused. Relief (mountain ridges) only shows on land.
    float gCont;
    float H(vec3 p){ return 0.25 + 0.6 * ridged(p * 6.0 + uSeed); }
    float bumpMask(vec3 p){ gCont = continent(p); return smoothstep(0.0, 0.05, gCont); }
    vec3 albedo(vec3 p, float h){
      vec3 s = p + uSeed;
      float c = gCont;
      h *= smoothstep(0.0, 0.05, c);
      float land = smoothstep(0.0, 0.03, c);
      vec3 deep = vec3(0.008, 0.05, 0.16);
      vec3 shallow = vec3(0.03, 0.25, 0.42);
      vec3 ocean = mix(deep, shallow, smoothstep(-0.2, 0.0, c));
      float lat = abs(p.y);
      float dry = smoothstep(-0.15, 0.3, fbm3(s * 3.0)) * (1.0 - smoothstep(0.2, 0.55, abs(lat - 0.25)));
      vec3 green = vec3(0.08, 0.2, 0.06);
      vec3 forest = vec3(0.04, 0.12, 0.04);
      vec3 desert = vec3(0.62, 0.48, 0.3);
      vec3 ground = mix(green, forest, smoothstep(0.2, 0.6, fbm3(s * 7.0) + 0.3));
      ground = mix(ground, desert, dry);
      ground = mix(ground, vec3(0.38, 0.33, 0.28), smoothstep(0.7, 0.95, h) * 0.6);   // mountains
      vec3 col = mix(ocean, ground, land);
      float ice = smoothstep(0.76, 0.84, lat + 0.06 * fbm3(s * 6.0));
      return mix(col, vec3(0.92, 0.95, 0.98), ice);
    }
  `,
} as const;

const FRAG_LIT = (kind: keyof typeof KINDS) => /* glsl */ `
${HEAD}
${KINDS[kind]}
void main(){
  vec3 p = normalize(vObj);
  float mask = bumpMask(p);
  float h = H(p);
  // Bump: gradient of the height field, projected onto the sphere.
  float e = 0.0025;
  vec3 g = vec3(H(normalize(p + vec3(e,0,0))) - h, H(normalize(p + vec3(0,e,0))) - h, H(normalize(p + vec3(0,0,e))) - h) / e;
  vec3 Ns = p;
  g -= dot(g, Ns) * Ns;
  g *= mask;
  vec3 N = normalize(Ns - uBump * g);
  vec3 L = normalize(vL);
  vec3 V = normalize(vV);
  vec3 alb = albedo(p, h);

  float d = dot(N, L);
  float ds = dot(Ns, L);
  float diff = clamp((d + 0.05) / 1.05, 0.0, 1.0) * smoothstep(-0.12, 0.1, ds);
  vec3 col = alb * diff * 1.9 + alb * 0.01;

  ${
    kind === "earth"
      ? /* glsl */ `
  float land = smoothstep(0.0, 0.03, gCont);
  vec3 Hh = normalize(L + V);
  float spec = pow(max(dot(Ns, Hh), 0.0), 90.0) * (1.0 - land) * smoothstep(0.0, 0.2, ds);
  col += vec3(1.0, 0.92, 0.8) * spec * 1.6;
  // City lights on the night side.
  float night = smoothstep(0.05, -0.2, ds);
  float cities = smoothstep(0.62, 0.9, snoise(p * 60.0 + uSeed) * 0.5 + 0.5) * smoothstep(0.2, 0.6, fbm3(p * 8.0 + uSeed) + 0.5);
  col += vec3(1.0, 0.68, 0.32) * cities * land * night * (1.0 - smoothstep(0.7, 0.8, abs(p.y))) * 1.4;`
      : ""
  }

  // Atmospheric rim, brighter on the day side.
  float fres = pow(1.0 - max(dot(Ns, V), 0.0), 4.0);
  col += uRim * fres * smoothstep(-0.35, 0.7, ds) * 0.9;
  col += uRim * pow(1.0 - max(dot(Ns, V), 0.0), 2.0) * uGlow * 0.35;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const FRAG_SUN = /* glsl */ `
${HEAD}
void main(){
  vec3 p = normalize(vObj) + uSeed;
  float t = uTime * 0.06;
  vec3 w = vec3(fbm3(p * 3.0 + t), fbm3(p * 3.0 - t + 4.0), fbm3(p * 3.0 + 8.0));
  float gran = fbm(p * 7.0 + w * 1.6 + t * 2.0);
  float cells = 1.0 - abs(snoise(p * 26.0 + w * 3.0 + t * 3.0));
  vec3 col = mix(uColA, uColB, smoothstep(-0.4, 0.6, gran));
  col = mix(col, uColC, pow(cells, 6.0) * 0.6);
  float spots = smoothstep(0.55, 0.75, fbm3(p * 2.2 - t * 0.5));
  col *= 1.0 - spots * 0.6;
  vec3 V = normalize(vV);
  float mu = max(dot(normalize(vObj), V), 0.0);
  col *= 0.55 + 0.45 * pow(mu, 0.4);        // limb darkening
  gl_FragColor = vec4(col * (1.45 + uGlow * 0.6), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export type PlanetKind = "gas" | "rock" | "earth" | "sun";

export type PlanetOpts = {
  kind: PlanetKind;
  colors: [string, string, string];
  rim?: string;
  seed?: number;
  bump?: number;
  lightPos?: THREE.Vector3;
};

export const SUN_DIR = new THREE.Vector3(-1, 0.4, 0.32).normalize();

export function planetMaterial({ kind, colors, rim = "#60a5fa", seed = 1, bump, lightPos }: PlanetOpts) {
  const defaultBump = { rock: 0.55, gas: 0.02, earth: 0.25, sun: 0 }[kind];
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: kind === "sun" ? FRAG_SUN : FRAG_LIT(kind),
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seed },
      uGlow: { value: 0 },
      uBump: { value: bump ?? defaultBump },
      uColA: { value: new THREE.Color(colors[0]) },
      uColB: { value: new THREE.Color(colors[1]) },
      uColC: { value: new THREE.Color(colors[2]) },
      uRim: { value: new THREE.Color(rim) },
      uLight: { value: SUN_DIR.clone() },
      uLightPos: { value: lightPos ?? new THREE.Vector3() },
      uPoint: { value: lightPos ? 1 : 0 },
    },
  });
}

/* Cloud shell for Earth: drifting, domain-warped, lit from the sun. */
export function cloudMaterial(seed = 3) {
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: /* glsl */ `
      ${HEAD}
      void main(){
        vec3 p = normalize(vObj);
        vec3 s = p + uSeed + vec3(uTime * 0.004, 0.0, 0.0);
        vec3 w = vec3(fbm3(s * 2.0), fbm3(s * 2.0 + 3.3), 0.0);
        float c = fbm(s * 3.2 + w * 1.4);
        float a = smoothstep(0.18, 0.55, c) * 0.85;
        float ds = dot(p, normalize(vL));
        float lit = smoothstep(-0.15, 0.4, ds);
        gl_FragColor = vec4(vec3(1.0) * (0.03 + lit * 1.6), a * (0.25 + 0.75 * lit));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seed },
      uGlow: { value: 0 },
      uBump: { value: 0 },
      uColA: { value: new THREE.Color() },
      uColB: { value: new THREE.Color() },
      uColC: { value: new THREE.Color() },
      uRim: { value: new THREE.Color() },
      uLight: { value: SUN_DIR.clone() },
      uLightPos: { value: new THREE.Vector3() },
      uPoint: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
  });
}

/*
 * Atmosphere shell (a back-faced sphere `shell` times the planet's radius):
 * a soft haze that is thickest at the planet's limb and fades to nothing at
 * the shell's edge, bright on the day side and almost gone on the night side.
 */
export function atmosphereMaterial(color: string, power = 3, strength = 1, lightPos?: THREE.Vector3, shell = 1.07, night = 0.08) {
  return new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vW;
      void main(){
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uPower; uniform float uStrength;
      uniform vec3 uLight; uniform vec3 uLightPos; uniform float uPoint;
      uniform float uEdge; uniform float uNight;
      varying vec3 vN; varying vec3 vW;
      void main(){
        vec3 V = normalize(cameraPosition - vW);
        vec3 N = normalize(vN);
        vec3 L = normalize(uPoint > 0.5 ? uLightPos - vW : uLight);
        float f = clamp(-dot(N, V), 0.0, 1.0);          // 0 at the shell's edge
        float haze = pow(clamp(f / uEdge, 0.0, 1.0), uPower);
        float day = smoothstep(-0.35, 0.5, dot(N, L));
        gl_FragColor = vec4(uColor * haze * uStrength * (uNight + day), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uPower: { value: power },
      uStrength: { value: strength },
      uLight: { value: SUN_DIR.clone() },
      uLightPos: { value: lightPos ?? new THREE.Vector3() },
      uPoint: { value: lightPos ? 1 : 0 },
      uEdge: { value: Math.sqrt(1 - 1 / (shell * shell)) },
      uNight: { value: night },
    },
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
}

/*
 * Planetary ring: hundreds of fine bands and gaps, lit by the sun, with the
 * planet's shadow falling across it. uCenter / uRadius describe the planet in
 * world space.
 */
export function ringMaterial(color: string, inner: number, outer: number, lightPos?: THREE.Vector3) {
  return new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec3 vP; varying vec3 vW;
      void main(){
        vP = position;
        vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uInner; uniform float uOuter;
      uniform vec3 uLight; uniform vec3 uLightPos; uniform float uPoint;
      uniform vec3 uCenter; uniform float uRadius; uniform float uSeed;
      varying vec3 vP; varying vec3 vW;
      ${NOISE}
      void main(){
        float r = (length(vP.xy) - uInner) / (uOuter - uInner);
        float band = 0.5 + 0.5 * snoise(vec3(r * 22.0, uSeed, 0.0));
        band *= 0.6 + 0.4 * (0.5 + 0.5 * snoise(vec3(r * 140.0, uSeed + 3.0, 0.0)));
        band *= 0.7 + 0.3 * (0.5 + 0.5 * snoise(vec3(r * 420.0, uSeed + 9.0, 0.0)));
        float gap = smoothstep(0.015, 0.0, abs(r - 0.62)) + smoothstep(0.008, 0.0, abs(r - 0.81));
        float edge = smoothstep(0.0, 0.04, r) * smoothstep(1.0, 0.94, r);
        float alpha = band * edge * (1.0 - gap) * 0.95;
        vec3 col = mix(uColor * 0.55, uColor, smoothstep(0.2, 0.9, r)) * (0.6 + 0.5 * band);
        // Planet shadow on the ring.
        vec3 L = normalize(uPoint > 0.5 ? uLightPos - vW : uLight);
        vec3 toC = uCenter - vW;
        float t = dot(toC, L);
        float miss = length(toC - L * t);
        float shadow = t > 0.0 ? smoothstep(uRadius * 0.96, uRadius * 1.04, miss) : 1.0;
        col *= 0.08 + 1.6 * shadow;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uInner: { value: inner },
      uOuter: { value: outer },
      uLight: { value: SUN_DIR.clone() },
      uLightPos: { value: lightPos ?? new THREE.Vector3() },
      uPoint: { value: lightPos ? 1 : 0 },
      uCenter: { value: new THREE.Vector3() },
      uRadius: { value: 1 },
      uSeed: { value: Math.random() * 10 },
    },
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

/* Radial-gradient sprite texture, generated once: stars, glows, flares. */
const glowCache = new Map<string, THREE.Texture>();
export function glowTexture(inner = "rgba(255,255,255,1)", outer = "rgba(255,255,255,0)", size = 256) {
  const key = `${inner}|${outer}|${size}`;
  const hit = glowCache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, inner);
  grd.addColorStop(0.12, inner.replace(/[\d.]+\)$/, "0.6)"));
  grd.addColorStop(0.35, inner.replace(/[\d.]+\)$/, "0.12)"));
  grd.addColorStop(1, outer);
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  glowCache.set(key, tex);
  return tex;
}

/* A star with diffraction spikes, for the constellation's highlighted star. */
let flareTex: THREE.Texture | null = null;
export function flareTexture() {
  if (flareTex) return flareTex;
  const size = 512;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const m = size / 2;
  const grd = g.createRadialGradient(m, m, 0, m, m, m);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.05, "rgba(220,235,255,0.9)");
  grd.addColorStop(0.2, "rgba(147,197,253,0.18)");
  grd.addColorStop(1, "rgba(96,165,250,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  g.globalCompositeOperation = "lighter";
  for (const [w, a] of [
    [0, 1],
    [Math.PI / 2, 1],
    [Math.PI / 4, 0.35],
    [-Math.PI / 4, 0.35],
  ] as const) {
    g.save();
    g.translate(m, m);
    g.rotate(w);
    const sg = g.createLinearGradient(-m, 0, m, 0);
    sg.addColorStop(0, "rgba(191,219,254,0)");
    sg.addColorStop(0.5, `rgba(255,255,255,${0.9 * a})`);
    sg.addColorStop(1, "rgba(191,219,254,0)");
    g.fillStyle = sg;
    g.fillRect(-m, -1.5, size, 3);
    g.restore();
  }
  flareTex = new THREE.CanvasTexture(c);
  flareTex.colorSpace = THREE.SRGBColorSpace;
  return flareTex;
}
