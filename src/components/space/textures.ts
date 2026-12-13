import * as THREE from "three";

/*
 * Procedural, high-resolution surface textures for spacecraft, painted once on
 * canvases at load time (no image downloads). Each comes with a matching bump
 * map so light catches panel seams, cell gaps and foil wrinkles.
 */

type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

const cache = new Map<string, THREE.CanvasTexture>();

function paint(key: string, w: number, h: number, draw: Draw, color = true) {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!, w, h);
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  cache.set(key, t);
  return t;
}

/* Deterministic PRNG so every load paints the same craft. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/* ---------------------------------------------------------------- Solar cells */
const CELLS_X = 8;
const CELLS_Y = 16;
function solarDraw(bump: boolean): Draw {
  return (g, w, h) => {
    const r = rng(7);
    g.fillStyle = bump ? "#000" : "#c9ccd2";
    g.fillRect(0, 0, w, h);
    const cw = w / CELLS_X;
    const ch = h / CELLS_Y;
    const gap = 3;
    for (let y = 0; y < CELLS_Y; y++) {
      for (let x = 0; x < CELLS_X; x++) {
        const px = x * cw + gap;
        const py = y * ch + gap;
        const sw = cw - gap * 2;
        const sh = ch - gap * 2;
        if (bump) {
          g.fillStyle = "#fff";
          g.fillRect(px, py, sw, sh);
          continue;
        }
        const v = r() * 0.12;
        const grd = g.createLinearGradient(px, py, px + sw, py + sh);
        grd.addColorStop(0, `rgb(${18 + v * 60},${34 + v * 80},${92 + v * 120})`);
        grd.addColorStop(1, `rgb(${10 + v * 40},${20 + v * 50},${58 + v * 90})`);
        g.fillStyle = grd;
        g.fillRect(px, py, sw, sh);
        // Silver bus bars and fine fingers.
        g.fillStyle = "rgba(190,200,215,0.55)";
        g.fillRect(px + sw * 0.32, py, 1.5, sh);
        g.fillRect(px + sw * 0.68, py, 1.5, sh);
        g.fillStyle = "rgba(160,175,200,0.12)";
        for (let f = 4; f < sh; f += 5) g.fillRect(px, py + f, sw, 0.6);
        // Clipped cell corners, like real mono-crystalline cells.
        g.fillStyle = "#c9ccd2";
        const k = 5;
        for (const [cx, cy, dx, dy] of [
          [px, py, 1, 1],
          [px + sw, py, -1, 1],
          [px, py + sh, 1, -1],
          [px + sw, py + sh, -1, -1],
        ]) {
          g.beginPath();
          g.moveTo(cx, cy);
          g.lineTo(cx + dx * k, cy);
          g.lineTo(cx, cy + dy * k);
          g.fill();
        }
      }
    }
  };
}
export const solarMap = () => paint("solar", 512, 1024, solarDraw(false));
export const solarBump = () => paint("solar-b", 512, 1024, solarDraw(true), false);

/* Back of a solar blanket: woven white kapton with hinge lines. */
export const blanketBack = () =>
  paint("blanket", 256, 512, (g, w, h) => {
    const r = rng(3);
    g.fillStyle = "#d9d3c3";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) {
      g.fillStyle = `rgba(${r() > 0.5 ? "255,250,240" : "120,110,90"},${r() * 0.08})`;
      g.fillRect(r() * w, r() * h, 2 + r() * 6, 1);
    }
    g.fillStyle = "rgba(90,80,60,0.35)";
    for (let y = 0; y < h; y += h / CELLS_Y) g.fillRect(0, y, w, 1);
  });

/* --------------------------------------------------- Gold MLI insulation foil */
function foilDraw(bump: boolean, tint: [number, number, number]): Draw {
  return (g, w, h) => {
    const r = rng(11);
    const [cr, cg, cb] = tint;
    g.fillStyle = bump ? "#808080" : `rgb(${cr},${cg},${cb})`;
    g.fillRect(0, 0, w, h);
    // Crinkles: many overlapping facets of slightly different brightness.
    for (let i = 0; i < 1400; i++) {
      const x = r() * w;
      const y = r() * h;
      const s = 6 + r() * 34;
      const l = r();
      g.fillStyle = bump
        ? `rgba(${l > 0.5 ? 255 : 0},${l > 0.5 ? 255 : 0},${l > 0.5 ? 255 : 0},${0.05 + r() * 0.12})`
        : `rgba(${Math.min(255, cr * (0.6 + l * 0.8))},${Math.min(255, cg * (0.6 + l * 0.8))},${Math.min(255, cb * (0.6 + l * 0.8))},${0.25 + r() * 0.35})`;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * s * 2, y + (r() - 0.5) * s);
      g.lineTo(x + (r() - 0.5) * s, y + (r() - 0.5) * s * 2);
      g.closePath();
      g.fill();
    }
    // Taped seams.
    g.fillStyle = bump ? "rgba(255,255,255,0.4)" : `rgba(${cr * 0.75},${cg * 0.75},${cb * 0.7},0.8)`;
    g.fillRect(0, h * 0.5 - 3, w, 6);
    g.fillRect(w * 0.5 - 3, 0, 6, h);
  };
}
export const goldFoil = () => paint("foil", 512, 512, foilDraw(false, [214, 160, 58]));
export const silverFoil = () => paint("foil-s", 512, 512, foilDraw(false, [200, 204, 212]));
export const foilBump = () => paint("foil-b", 512, 512, foilDraw(true, [0, 0, 0]), false);

/* ----------------------------------------------------- Painted hull panelling */
function hullDraw(bump: boolean): Draw {
  return (g, w, h) => {
    const r = rng(5);
    g.fillStyle = bump ? "#bbb" : "#e4e6ea";
    g.fillRect(0, 0, w, h);
    const cols = 8;
    const rows = 4;
    const pw = w / cols;
    const ph = h / rows;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const v = r();
        if (!bump) {
          g.fillStyle = `rgba(${v > 0.85 ? "170,175,185" : "255,255,255"},${0.05 + r() * 0.1})`;
          g.fillRect(x * pw, y * ph, pw, ph);
        }
        // Seams.
        g.fillStyle = bump ? "#222" : "rgba(80,86,96,0.7)";
        g.fillRect(x * pw, y * ph, pw, 2);
        g.fillRect(x * pw, y * ph, 2, ph);
        // Rivets along panel edges.
        g.fillStyle = bump ? "#fff" : "rgba(140,146,156,0.8)";
        for (let k = 8; k < pw; k += 12) {
          g.fillRect(x * pw + k, y * ph + 6, 2, 2);
          g.fillRect(x * pw + k, y * ph + ph - 7, 2, 2);
        }
        // Occasional hatch or grapple fixture.
        if (v > 0.9) {
          g.strokeStyle = bump ? "#333" : "rgba(70,76,86,0.8)";
          g.lineWidth = 2;
          g.strokeRect(x * pw + pw * 0.25, y * ph + ph * 0.25, pw * 0.5, ph * 0.5);
        }
      }
    }
    if (!bump) {
      // Subtle grime streaks.
      for (let i = 0; i < 60; i++) {
        g.fillStyle = `rgba(90,80,70,${r() * 0.04})`;
        g.fillRect(r() * w, r() * h, 1 + r() * 3, 20 + r() * 80);
      }
    }
  };
}
export const hullMap = () => paint("hull", 1024, 512, hullDraw(false));
export const hullBump = () => paint("hull-b", 1024, 512, hullDraw(true), false);

/* ----------------------------------------------------- Radiator panels (white) */
export const radiatorMap = () =>
  paint("rad", 256, 512, (g, w, h) => {
    g.fillStyle = "#f1f2f4";
    g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 8) {
      g.fillStyle = "rgba(150,158,170,0.45)";
      g.fillRect(x, 0, 2, h);
    }
    g.fillStyle = "rgba(110,118,130,0.6)";
    for (let y = 0; y < h; y += h / 4) g.fillRect(0, y, w, 3);
  });

/* --------------------------------------- Habitat windows (emissive light map) */
export const windowsMap = () =>
  paint("win", 2048, 128, (g, w, h) => {
    const r = rng(19);
    g.fillStyle = "#000";
    g.fillRect(0, 0, w, h);
    for (let x = 10; x < w; x += 26) {
      if (r() < 0.22) continue; // some cabins dark
      const warm = r() > 0.25;
      g.fillStyle = warm ? `rgba(255,${190 + r() * 40},${120 + r() * 50},1)` : "rgba(170,210,255,1)";
      g.fillRect(x, h * 0.36, 12, h * 0.28);
    }
  });
