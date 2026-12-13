"use client";

/**
 * Mission-control radio. Everything is synthesised with the Web Audio API (no
 * files to load) and routed through a narrow "radio" band so it all sounds
 * like it is coming over comms:
 *
 *  - a quiet bed of static with crackle,
 *  - now and then a distant transmission: Quindar intro tone, garbled
 *    chatter, Quindar outro tone (the beeps heard on Apollo loops),
 *  - console beeps, target locks, Morse bursts and a touchdown call for
 *    interactions.
 *
 * The AudioContext is only created after a user gesture, as browsers require.
 */

type Listener = (on: boolean) => void;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let radio: AudioNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let bed: { stop: () => void } | null = null;
let enabled = false;
let lastTick = 0;
const listeners = new Set<Listener>();

function ensure() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);

    // Radio band: 300 Hz – 3.2 kHz with a touch of drive.
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 300;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 3200;
    const drive = ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const x = (i / 1023) * 2 - 1;
      curve[i] = Math.tanh(x * 2.2);
    }
    drive.curve = curve;
    hp.connect(lp).connect(drive).connect(master);
    radio = hp;

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/** A noise source, looping or one-shot. */
function noise(c: AudioContext, loop = false) {
  const s = c.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = loop;
  return s;
}

/** A plain tone with a short attack/release, into the radio band. */
function tone(freq: number, start: number, dur: number, gain = 0.06, type: OscillatorType = "sine") {
  const c = ctx!;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + 0.008);
  g.gain.setValueAtTime(gain, start + dur - 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(radio!);
  o.start(start);
  o.stop(start + dur + 0.02);
}

/** Short burst of squelch static. */
function squelch(start: number, dur = 0.12, gain = 0.07) {
  const c = ctx!;
  const s = noise(c);
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = 1800;
  f.Q.value = 0.6;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, start);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  s.connect(f).connect(g).connect(radio!);
  s.start(start, Math.random());
  s.stop(start + dur + 0.02);
}

/** Garbled "voice": noise through two wandering formants, cut into syllables. */
function chatter(start: number, dur: number, gain = 0.05) {
  const c = ctx!;
  const s = noise(c, true);
  const f1 = c.createBiquadFilter();
  const f2 = c.createBiquadFilter();
  f1.type = f2.type = "bandpass";
  f1.Q.value = 6;
  f2.Q.value = 8;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, start);
  s.connect(f1).connect(g);
  s.connect(f2).connect(g);
  g.connect(radio!);
  let t = start;
  while (t < start + dur) {
    const syl = 0.07 + Math.random() * 0.13;
    f1.frequency.setValueAtTime(450 + Math.random() * 500, t);
    f2.frequency.setValueAtTime(1200 + Math.random() * 1100, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain * (0.5 + Math.random() * 0.8), t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + syl);
    t += syl + (Math.random() < 0.2 ? 0.15 + Math.random() * 0.2 : 0.02);
  }
  s.start(start);
  s.stop(t + 0.05);
}

const MORSE: Record<string, string> = {
  A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.", H: "....", I: "..",
  J: ".---", K: "-.-", L: ".-..", M: "--", N: "-.", O: "---", P: ".--.", Q: "--.-", R: ".-.",
  S: "...", T: "-", U: "..-", V: "...-", W: ".--", X: "-..-", Y: "-.--", Z: "--..",
};

function morse(text: string, start: number, unit = 0.055, freq = 760) {
  let t = start;
  for (const ch of text.toUpperCase()) {
    if (ch === " ") {
      t += unit * 4;
      continue;
    }
    for (const sym of MORSE[ch] ?? "") {
      const d = sym === "." ? unit : unit * 3;
      tone(freq, t, d, 0.045, "sine");
      t += d + unit;
    }
    t += unit * 2;
  }
  return t;
}

/** One distant transmission on the loop. */
function transmission() {
  const c = ensure();
  if (!c || !enabled) return;
  const t = c.currentTime + 0.05;
  tone(2525, t, 0.25, 0.035);
  const len = 1.2 + Math.random() * 1.8;
  chatter(t + 0.3, len, 0.035);
  tone(2475, t + 0.4 + len, 0.25, 0.035);
  squelch(t + 0.7 + len, 0.09, 0.035);
}

function startBed() {
  const c = ensure();
  if (!c || !master || !radio || bed) return;

  // Static floor.
  const hiss = noise(c, true);
  const hf = c.createBiquadFilter();
  hf.type = "bandpass";
  hf.frequency.value = 2400;
  hf.Q.value = 0.4;
  const hg = c.createGain();
  hg.gain.setValueAtTime(0, c.currentTime);
  hg.gain.linearRampToValueAtTime(0.012, c.currentTime + 2);
  hiss.connect(hf).connect(hg).connect(radio);
  hiss.start();

  // Low room tone of a control room full of consoles.
  const hum = c.createOscillator();
  const humG = c.createGain();
  hum.frequency.value = 60;
  humG.gain.value = 0.012;
  hum.connect(humG).connect(master);
  hum.start();

  let alive = true;
  const crackle = () => {
    if (!alive) return;
    if (Math.random() < 0.6) squelch(c.currentTime, 0.012 + Math.random() * 0.02, 0.025 + Math.random() * 0.03);
    setTimeout(crackle, 120 + Math.random() * 600);
  };
  const loop = () => {
    if (!alive) return;
    transmission();
    setTimeout(loop, 7000 + Math.random() * 9000);
  };
  setTimeout(crackle, 400);
  setTimeout(loop, 2500);

  bed = {
    stop: () => {
      alive = false;
      const t = c.currentTime;
      hg.gain.cancelScheduledValues(t);
      hg.gain.setValueAtTime(hg.gain.value, t);
      hg.gain.linearRampToValueAtTime(0, t + 0.4);
      humG.gain.linearRampToValueAtTime(0, t + 0.4);
      setTimeout(() => {
        hiss.stop();
        hum.stop();
      }, 500);
    },
  };
}

function ready() {
  if (!enabled) return null;
  const c = ensure();
  return c && radio ? c : null;
}

export const sound = {
  get enabled() {
    return enabled;
  },
  set(on: boolean) {
    enabled = on;
    if (on) {
      startBed();
      const c = ensure();
      if (c) {
        squelch(c.currentTime, 0.15, 0.08);
        tone(2525, c.currentTime + 0.18, 0.25, 0.05);
      }
    } else {
      bed?.stop();
      bed = null;
    }
    listeners.forEach((l) => l(on));
  },
  toggle() {
    sound.set(!enabled);
  },
  subscribe(l: Listener) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },

  /** Console beep. */
  blip(freq = 880, dur = 0.08) {
    const c = ready();
    if (!c) return;
    tone(freq, c.currentTime, Math.max(dur, 0.05), 0.05, "square");
  },

  /** Tiny static click, for hovering over things. Rate-limited. */
  tick() {
    const c = ready();
    if (!c) return;
    if (c.currentTime - lastTick < 0.06) return;
    lastTick = c.currentTime;
    squelch(c.currentTime, 0.018, 0.05);
  },

  /** Quindar tone: 2525 Hz opens a transmission, 2475 Hz closes it. */
  quindar(open = true) {
    const c = ready();
    if (!c) return;
    tone(open ? 2525 : 2475, c.currentTime, 0.25, 0.05);
  },

  /** Target lock: two rising console beeps, pitch keyed to the target. */
  lock(i = 0) {
    const c = ready();
    if (!c) return;
    const base = 660 + i * 70;
    tone(base, c.currentTime, 0.06, 0.05, "square");
    tone(base * 1.5, c.currentTime + 0.09, 0.09, 0.05, "square");
  },

  /** An outgoing transmission: squelch, Quindar, a short Morse call sign. */
  transmit() {
    const c = ready();
    if (!c) return;
    const t = c.currentTime;
    squelch(t, 0.08, 0.06);
    tone(2525, t + 0.1, 0.2, 0.045);
    const end = morse("CQ", t + 0.4);
    tone(2475, end + 0.05, 0.2, 0.045);
  },

  /** "Contact light": a thump on landing, then a burst of chatter from the ground. */
  touchdown() {
    const c = ready();
    if (!c || !master) return;
    const t = c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.4);
    g.gain.setValueAtTime(0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + 0.55);
    tone(2525, t + 0.5, 0.25, 0.045);
    chatter(t + 0.8, 1.1, 0.045);
    tone(2475, t + 2, 0.25, 0.045);
  },

  /** Countdown pip: mission-control 1 kHz, higher on the last one. */
  count(last = false) {
    const c = ready();
    if (!c) return;
    tone(last ? 1500 : 1000, c.currentTime, 0.16, 0.06);
  },

  /** Liftoff: rising static roar with a low rumble underneath. */
  whoosh(dur = 0.9, from = 300, to = 2400) {
    const c = ready();
    if (!c || !master) return;
    const t = c.currentTime;
    const s = noise(c, true);
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 0.9;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.14, t + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(radio!);
    s.start(t);
    s.stop(t + dur + 0.05);

    const rumble = c.createOscillator();
    const rg = c.createGain();
    rumble.type = "sawtooth";
    rumble.frequency.setValueAtTime(42, t);
    rumble.frequency.linearRampToValueAtTime(30, t + dur);
    const rl = c.createBiquadFilter();
    rl.type = "lowpass";
    rl.frequency.value = 140;
    rg.gain.setValueAtTime(0.0001, t);
    rg.gain.exponentialRampToValueAtTime(0.12, t + dur * 0.3);
    rg.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    rumble.connect(rl).connect(rg).connect(master);
    rumble.start(t);
    rumble.stop(t + dur + 0.05);
  },
};
