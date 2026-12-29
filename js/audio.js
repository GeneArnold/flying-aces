// Sound: every effect is made with the Web Audio API. Browsers only allow sound after a touch, and
// Android only once the touch has ended, so unlock() runs on both the start and the end of a touch.
let ctx = null;
let out = null; // everything goes through this: it evens out the loudness when a lot happens at once
let master = null; // the mute: cuts off what is already playing too
let enabled = true;
let noiseBuffer = null;

export function setEnabled(on) {
  enabled = on;
  if (master) master.gain.value = on ? 1 : 0;
}
// Three controls and no more (Gene, 2026-12-27): a mute for everything, the music by itself, and the effects
// by themselves (every sound that isn't music: guns, explosions, coins, buttons).
const parts = { effects: true, music: true };
export function setPart(part, on) {
  parts[part] = on;
}

export function unlock() {
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    ctx = new AudioCtx();
    out = ctx.createDynamicsCompressor();
    out.threshold.value = -16; // leaves single sounds alone
    out.ratio.value = 12;
    master = ctx.createGain();
    master.gain.value = enabled ? 1 : 0;
    out.connect(master).connect(ctx.destination);
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
}

const ready = () => enabled && ctx && ctx.state === "running";

function tone(freq, duration, { type = "square", volume = 0.05, slideTo = null, delay = 0 } = {}) {
  if (!ready()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + duration);
  gain.gain.setValueAtTime(volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain).connect(out);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

function noise(duration, { volume = 0.15, filter = 1200, type = "lowpass", delay = 0 } = {}) {
  if (!ready()) return;
  const t0 = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = filter;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  src.connect(f).connect(gain).connect(out);
  src.start(t0, Math.random() * 0.1);
  src.stop(t0 + duration + 0.02);
}

const run = (notes, each, opts) => notes.forEach((f, i) => tone(f, each * 1.4, { ...opts, delay: i * each }));

// Has it been long enough since this sound last played? Keeps the ones that repeat from piling up.
const last = {};
function rested(name, gap) {
  if (!ready() || ctx.currentTime - (last[name] ?? -9) < gap) return false;
  last[name] = ctx.currentTime;
  return true;
}

// The guns. Each is a burst of noise (the bang) over a falling note (the kick), with most of its sound
// between 200 and 1500 Hz, which small phone speakers can play. k: the plane's pitch, higher for lighter guns.
// Compare them at tools/sounds.html.
export const GUNS = {
  machine: (k) => { noise(0.13, { volume: 0.198, filter: 1500 * k }); tone(290 * k, 0.13, { volume: 0.047, slideTo: 85 * k }); },
  arcade: (k) => { tone(980 * k, 0.14, { volume: 0.06, slideTo: 170 * k }); noise(0.06, { volume: 0.096, filter: 2000 }); },
  heavy: (k) => { noise(0.2, { volume: 0.385, filter: 850 * k }); tone(230 * k, 0.2, { type: "sawtooth", volume: 0.091, slideTo: 55 * k }); },
  double: (k) => { for (const delay of [0, 0.055]) { noise(0.08, { volume: 0.162, filter: 1700 * k, delay }); tone(340 * k, 0.08, { volume: 0.036, slideTo: 120 * k, delay }); } },
};
const VOICE = { hero: ["machine", 1], hummingbird: ["machine", 1.3], porcupine: ["machine", 0.85], bathtub: ["heavy", 1.15], thunderbox: ["heavy", 0.85], golden: ["machine", 1.1] };
export function shoot(plane) {
  if (!parts.effects) return;
  const [gun, k] = VOICE[plane];
  GUNS[gun](k * (0.96 + Math.random() * 0.08)); // never quite the same twice
}

const SOUNDS = {
  tick: () => tone(900, 0.04, { volume: 0.03 }),
  pop: () => tone(520, 0.09, { type: "triangle", volume: 0.08, slideTo: 780 }),
  engine: () => { for (let i = 0; i < 9; i++) tone(70 + i * 9, 0.09, { type: "sawtooth", volume: 0.07, delay: i * (0.12 - i * 0.008) }); noise(0.9, { volume: 0.06, filter: 500 }); },
  hit: () => { if (rested("hit", 0.09)) { noise(0.08, { volume: 0.13, filter: 1000 }); tone(300, 0.08, { type: "triangle", volume: 0.06, slideTo: 130 }); } }, // shots landing: a dull thud
  nope: () => { tone(200, 0.1, { volume: 0.05 }); tone(150, 0.16, { volume: 0.05, delay: 0.1 }); },
  launch: () => { noise(0.18, { volume: 0.12, filter: 700 }); tone(320, 0.18, { type: "triangle", volume: 0.09, slideTo: 90 }); },
  bang: () => { noise(0.32, { volume: 0.42, filter: 1100 }); tone(190, 0.26, { type: "triangle", volume: 0.13, slideTo: 50 }); },
  boom: () => { noise(0.7, { volume: 0.32, filter: 520 }); tone(120, 0.7, { type: "sawtooth", volume: 0.08, slideTo: 28 }); },
  clang: () => { noise(0.06, { volume: 0.2, filter: 1800 }); for (const [f, v] of [[311, 0.09], [523, 0.06], [863, 0.04], [1290, 0.02]]) tone(f, 0.7, { type: "triangle", volume: v }); }, // a big piece of metal
  splash: () => noise(0.5, { volume: 0.1, filter: 1500, type: "bandpass", delay: 0.1 }),
  coin: () => { tone(988, 0.05, { volume: 0.022 }); tone(1319, 0.14, { volume: 0.022, delay: 0.05 }); },
  pilot: () => run([660, 880, 1100], 0.06, { type: "triangle", volume: 0.07 }),
  power: () => run([392, 523, 659, 784, 1047], 0.06, { volume: 0.045 }),
  hurt: () => { noise(0.35, { volume: 0.28, filter: 800 }); tone(260, 0.35, { type: "sawtooth", volume: 0.08, slideTo: 60 }); },
  loop: () => { tone(240, 0.5, { type: "sawtooth", volume: 0.05, slideTo: 760 }); tone(760, 0.45, { type: "sawtooth", volume: 0.04, slideTo: 240, delay: 0.5 }); },
  whistle: () => tone(1500, 0.5, { type: "sine", volume: 0.07, slideTo: 300 }),
  zap: () => { noise(0.12, { volume: 0.14, filter: 3200, type: "highpass" }); tone(900, 0.12, { type: "sawtooth", volume: 0.04, slideTo: 120 }); },
  warn: () => run([880, 880, 880], 0.12, { type: "triangle", volume: 0.07 }),
  siren: () => { for (let i = 0; i < 3; i++) { tone(420, 0.4, { type: "sawtooth", volume: 0.045, slideTo: 760, delay: i * 0.8 }); tone(760, 0.4, { type: "sawtooth", volume: 0.045, slideTo: 420, delay: i * 0.8 + 0.4 }); } },
  cheer: () => run([523, 659, 784, 1047, 784, 1047], 0.1, { volume: 0.05 }),
  fanfare: () => run([392, 392, 392, 523, 659, 523, 659, 784], 0.12, { volume: 0.055 }),
  groan: () => run([392, 349, 311, 233], 0.2, { type: "triangle", volume: 0.09 }),
};
export const play = (name) => parts.effects && SOUNDS[name]?.();

// Dun… dun… DUN. Low brass and a drum; the third one is the big one.
export function dun(which) {
  if (!parts.effects) return;
  const [f, long] = [[98, 0.7], [92.5, 0.7], [65.4, 2.4]][which];
  for (const [k, volume] of [[1, 0.13], [1.005, 0.13], [2, 0.09], [3, 0.05], [4, 0.03]]) tone(f * k, long, { type: "sawtooth", volume });
  if (which === 2) for (const k of [1.2, 1.41, 2.4]) tone(f * k * 2, long, { type: "sawtooth", volume: 0.045 }); // the sour chord
  noise(long * 0.6, { volume: which === 2 ? 0.6 : 0.35, filter: 260 });
}

// ---- music ----
// Missions: a march of our own. Bosses: the Ride of the Valkyries (Wagner, 1856: public domain). The extra
// boss: In the Hall of the Mountain King (Grieg, 1875: public domain).
// The play scene calls beat() on every step, so the music pauses with the game.
const n = (name) => {
  const [, note, sharp, octave] = /([A-G])(#?)(\d)/.exec(name);
  return 440 * 2 ** (({ C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 }[note] + (sharp ? 1 : 0)) / 12 + Number(octave) - 4);
};
const line = (s) => s.split(" ").map((x) => (x === "." ? 0 : n(x)));
const MARCH = {
  bass: line("C3 . G2 . C3 . G2 . F2 . C3 . G2 . D3 . C3 . G2 . A2 . E3 . F2 . G2 . C3 . G2 ."),
  lead: line("C5 . . G4 C5 . E5 . F5 . E5 . D5 . . . C5 . . G4 A4 . C5 . D5 . B4 . C5 . . ."),
};
// 9/8 bars in sixteenths of a triplet: nine steps to a bar, two notes on the off-beat
const RIDE = {
  bass: line("B2 . . B2 . . B2 . . B2 . . B2 . . B2 . . D3 . . D3 . . D3 . . D3 . . D3 . . D3 . ."),
  lead: line("B4 . F#4 B4 . . D5 . . B4 . . . . . D5 . B4 D5 . . F#5 . . D5 . . . . . F#5 . D5 F#5 . ."),
};
// creeps in low, then comes back an octave up
const CREEP = "B3 C#4 D4 E4 F#4 D4 F#4 . F4 C#4 F4 . E4 C4 E4 . B3 C#4 D4 E4 F#4 D4 F#4 B4 A4 F#4 D4 F#4 A4 . . .";
const HALL = {
  bass: line("B2 . F#3 . B2 . F#3 . A#2 . F3 . A2 . E3 . B2 . F#3 . B2 . F#3 . D3 . A3 . D3 . A3 ."),
  lead: line(`${CREEP} ${CREEP.replace(/\d/g, (d) => Number(d) + 1)}`),
};
const TUNES = { march: MARCH, ride: RIDE, hall: HALL, parade: MARCH };
export const STEP = { march: 0.135, ride: 0.125, hall: 0.17, parade: 0.15 };
export function beat(step, name) {
  if (!parts.music) return;
  const tune = TUNES[name];
  const bass = tune.bass[step % tune.bass.length];
  const lead = tune.lead[step % tune.lead.length];
  const boss = name === "ride" || name === "hall";
  if (bass) tone(bass, 0.16, { type: "triangle", volume: 0.085 });
  if (!boss && step % 4 === 2) noise(0.05, { volume: 0.03, filter: 3500, type: "highpass" });
  // the march's melody comes and goes, so it never nags
  if (lead && (name !== "march" || Math.floor(step / 64) % 2)) tone(lead, boss ? 0.22 : 0.17, { volume: name === "march" ? 0.018 : name === "parade" ? 0.035 : 0.026 });
}
