// The bosses' war faces: armour bolted on the nose, the way real crews painted shark mouths on theirs. Mean, and it
// falls to bits: mood 0 whole, 1 cracked, 2 nearly gone. About 100 wide, the right way up, mouth to the front.
// Every mission has its own: the boss's colours weathered by the region, plus something from the mission's name
// (LOOKS). The boss wears it, you take it, and it becomes that mission's medal, so no two medals are alike.
import { oval, poly, INK } from "./textures.js";

const WAR = {
  duchess: { plate: "#8a4a30", dark: "#5b2c1e", light: "#b9714e", eye: "#ffb52e" },
  barn: { plate: "#a5402f", dark: "#6b2218", light: "#d97a62", eye: "#ffe14d", planks: true },
  windbag: { plate: "#7a3a86", dark: "#47204f", light: "#b06fbd", eye: "#ff4d4d" },
  trolley: { plate: "#5f6773", dark: "#363c46", light: "#98a2b0", eye: "#ff5a36" },
  soggy: { plate: "#2f6b5c", dark: "#173b33", light: "#64a894", eye: "#c8ff4d" },
  king: { plate: "#8c7432", dark: "#4b3a14", light: "#e8c65a", eye: "#ff2e2e", crown: true },
  mother: { plate: "#a8456f", dark: "#5e1d3b", light: "#e08bb0", eye: "#ff2e2e", mum: true },
};
const SHAPE = [[-44, -38], [-20, -47], [0, -40], [20, -47], [44, -38], [50, -6], [40, 24], [20, 48], [0, 55], [-20, 48], [-40, 24], [-50, -6]];

const mix = (a, b, k) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("");
const line = (c, points, colour, width) => { c.strokeStyle = colour; c.lineWidth = width; c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
const glow = (c, points, colour, width) => { c.save(); c.shadowColor = colour; c.shadowBlur = 10; line(c, points, colour, width); line(c, points, "#fff0b0", width * 0.35); c.restore(); };
const at = (c, x, y, turn, draw, k = 1) => { c.save(); c.translate(x, y); c.rotate(turn); c.scale(k, k); draw(); c.restore(); };
const both = (draw) => { for (const d of [-1, 1]) draw(d); };
const ring = (n, r, r2) => Array.from({ length: n * 2 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / n; const k = i % 2 ? r2 : r; return [Math.cos(a) * k, Math.sin(a) * k]; });
const flame = (c, x, y, k) => at(c, x, y, 0, () => {
  poly(c, [[-13, 6], [-15, -10], [-8, -5], [-5, -27], [3, -13], [9, -21], [13, -4], [12, 6]], "#e8402a", 2.4);
  poly(c, [[-7, 6], [-7, -5], [-2, -14], [3, -4], [7, -8], [7, 6]], "#ffc23a", 0);
}, k);
const ice = (c, x, y, w, h) => { poly(c, [[x - w, y], [x + w, y], [x, y + h]], "#d9f4ff", 1.8); poly(c, [[x - w * 0.4, y + 1], [x, y + 1], [x - w * 0.1, y + h * 0.7]], "#ffffff", 0); };

// What the weather in each region does to the metal.
const REGION_METAL = [["#e8c07a", 0.12], ["#4a7391", 0.4], ["#c4e9f7", 0.52], ["#1c1214", 0.6], ["#18265c", 0.55], ["#e0b040", 0.32]];
// behind: under the plate. paint: on it, below the eyes and teeth. front: over everything.
const LOOKS = [
  { // CORAL BAY: a starfish and coral
    behind: (c) => both((d) => { for (const [a, l] of [[0.35, 40], [0.8, 34], [1.2, 26]]) line(c, [[d * 30, -30], [d * (30 + Math.sin(a) * l), -30 - Math.cos(a) * l]], "#ff7f6e", 8); }),
    front: (c) => at(c, -31, 25, 0.3, () => { poly(c, ring(5, 16, 7), "#ff9a3c", 2); for (const [x, y] of ring(5, 8, 4).filter((_, i) => i % 2 === 0)) oval(c, x, y, 1.6, 1.6, "#fff0c4", 0); }) },
  { // PALM ISLANDS: palm fronds and a coconut
    behind: (c) => { for (const a of [-1.35, -0.9, -0.45, 0, 0.45, 0.9, 1.35]) at(c, 0, -34, a, () => { poly(c, [[-7, 0], [-10, -26], [0, -50], [10, -26], [7, 0]], "#3f9b3a", 2.2); line(c, [[0, -4], [0, -44]], "#1f5e22", 2); }); },
    front: (c) => { oval(c, 0, -44, 12, 12, "#7a4a26", 2.4); for (const [x, y] of [[-4, -47], [4, -47], [0, -40]]) oval(c, x, y, 2, 2, "#2f1a0c", 0); } },
  { // LAGOON LANE: hung with seaweed
    front: (c) => { for (const [x, l] of [[-44, 52], [-36, 30], [38, 34], [45, 58]]) { line(c, Array.from({ length: 8 }, (_, i) => [x + Math.sin(i * 1.3) * 4, -40 + (i * l) / 7]), "#14321c", 9); line(c, Array.from({ length: 8 }, (_, i) => [x + Math.sin(i * 1.3) * 4, -40 + (i * l) / 7]), "#8fcf4a", 5); } line(c, [[-44, -40], [-16, -47], [0, -39], [18, -47], [45, -40]], "#6fb03a", 7); } },
  { // SUNSET STRAIT: a rising sun on the brow
    paint: (c) => { for (let i = 0; i < 9; i++) { const a = Math.PI * (1 + i / 8); at(c, 0, -14, a, () => poly(c, [[12, -2.5], [70, -9], [70, 9], [12, 2.5]], "#ff9a3c", 0)); } oval(c, 0, -20, 15, 15, "#ffd84a", 0); } },
  { // THUNDER ALLEY: lightning
    paint: (c) => both((d) => glow(c, [[d * 34, 6], [d * 24, 18], [d * 34, 22], [d * 22, 40]], "#ffe14d", 4)),
    behind: (c) => both((d) => poly(c, [[d * 24, -36], [d * 54, -84], [d * 44, -58], [d * 66, -62], [d * 40, -26]], "#ffe14d", 3)) },
  { // SQUALL POINT: patched with tin, and leaking
    front: (c) => { at(c, 30, -34, 0.35, () => { poly(c, [[-15, -10], [15, -12], [17, 9], [-13, 11]], "#aab7c2", 2.4); for (const [x, y] of [[-11, -7], [11, -8], [12, 5], [-9, 7]]) oval(c, x, y, 2, 2, "#4d5a66", 0); }); for (const [x, y] of [[-46, 8], [-40, 32], [46, 14], [36, 40]]) poly(c, [[x, y - 10], [x + 5, y + 2], [x, y + 7], [x - 5, y + 2]], "#7fd0ff", 1.6); } },
  { // SHIPWRECK SHOALS: an eyepatch and barnacles
    front: (c) => { line(c, [[-46, -34], [44, 8]], "#15100f", 5); poly(c, [[-42, -26], [-9, -12], [-14, 8], [-28, 12], [-42, 0]], "#221a1a", 2.4); line(c, [[-34, -14], [-19, 2]], "#e9dcc0", 3); line(c, [[-34, 2], [-19, -14]], "#e9dcc0", 3); for (const [x, y, r] of [[38, 22, 7], [28, 33, 5.5], [43, 9, 5], [-34, 28, 6]]) { oval(c, x, y, r, r, "#cfd6cf", 1.8); oval(c, x, y, r * 0.4, r * 0.4, "#39433d", 0); } } },
  { // HURRICANE HARBOR: a storm painted round one eye, and vanes torn sideways
    behind: (c) => { for (const [y, l] of [[-34, 14], [-18, 20], [0, 13]]) poly(c, [[36, y - 6], [44 + l, y - 14], [50 + l * 0.6, y - 2], [36, y + 8]], "#7f93a5", 2.4); },
    paint: (c) => { for (const [k, w] of [[0, 5], [Math.PI, 5]]) line(c, Array.from({ length: 26 }, (_, i) => { const a = k + i * 0.3; return [24 + Math.cos(a) * i * 2.2, -8 + Math.sin(a) * i * 2.2]; }), "#dff1ff", w); } },
  { // FROSTBITE SOUND: icicles
    front: (c) => { for (const [x, h] of [[-42, 24], [-33, 13], [33, 15], [42, 27]]) ice(c, x, -24, 5, h); for (const [x, y, h] of [[-30, 36, 26], [-14, 48, 22], [0, 52, 26], [14, 48, 18], [30, 36, 28]]) ice(c, x, y, 6, h); } },
  { // ICEBERG ALLEY: horns of ice
    behind: (c) => both((d) => { poly(c, [[d * 20, -36], [d * 46, -90], [d * 60, -62], [d * 46, -24]], "#bfe9fa", 3); poly(c, [[d * 27, -40], [d * 46, -84], [d * 45, -48]], "#ffffff", 0); }),
    front: (c) => poly(c, [[-14, -44], [0, -70], [14, -44], [0, -36]], "#d9f4ff", 2.6) },
  { // PENGUIN POINT: painted like one
    metal: { plate: "#23303f", dark: "#0f1720", light: "#4f6377" },
    paint: (c) => both((d) => oval(c, d * 23, 6, 24, 34, "#f4f8fb", 0)),
    front: (c) => { poly(c, [[-11, -10], [11, -10], [0, 20]], "#ff9a2e", 2.6); line(c, [[-7, 0], [7, 0]], "#b85a10", 2); } },
  { // THE BIG CHILL: frozen solid, snow on top
    front: (c) => { c.save(); c.globalAlpha = 0.2; poly(c, [[-56, -44], [-30, -56], [36, -54], [58, -36], [56, 32], [30, 60], [-32, 60], [-57, 28]], "#9fe4ff", 3); c.restore(); line(c, [[-46, 20], [-46, -20], [-38, -34]], "#ffffff", 4); for (const [x, y, r] of [[-34, -48, 13], [-14, -55, 15], [10, -54, 15], [32, -48, 13]]) oval(c, x, y, r, r * 0.8, "#ffffff", 2.2); for (const [x, y, r] of [[-34, -45, 12], [-14, -51, 14], [10, -50, 14], [32, -45, 12]]) oval(c, x, y, r, r * 0.7, "#ffffff", 0); } },
  { // EMBER ISLES: lava in the cracks
    paint: (c) => { glow(c, [[-46, 0], [-34, 10], [-38, 22], [-24, 34], [-26, 50]], "#ff6a1e", 4.5); glow(c, [[46, 4], [35, 14], [38, 26], [24, 38]], "#ff6a1e", 4.5); glow(c, [[0, -42], [-6, -28], [3, -18]], "#ff6a1e", 4.5); glow(c, [[30, -46], [24, -32], [36, -26]], "#ff6a1e", 4); } },
  { // CINDER STRAIT: its head on fire
    behind: (c) => { for (const [x, y, k] of [[-34, -34, 1.25], [34, -34, 1.25], [-14, -40, 1.7], [15, -40, 1.6]]) flame(c, x, y, k); } },
  { // MOUNT GRUMBLE: a volcano for a hat
    behind: (c) => { for (const [x, y, r] of [[-14, -90, 9], [6, -94, 11], [20, -86, 8]]) oval(c, x, y, r, r, "#6b5a5a", 2); poly(c, [[-42, -34], [-15, -80], [15, -80], [42, -34]], "#4a3434", 3); poly(c, [[-15, -80], [15, -80], [20, -64], [12, -48], [6, -66], [-2, -42], [-8, -66], [-19, -58]], "#ff6a1e", 2); } },
  { // THE FRYING PAN: grill marks and a fried egg
    paint: (c) => { for (let i = -3; i < 5; i++) line(c, [[i * 20 - 30, -50], [i * 20 + 10, 60]], "#0c0808", 6); },
    front: (c) => at(c, 27, -42, 0.2, () => { poly(c, [[-19, 2], [-14, -11], [0, -13], [14, -12], [20, 0], [12, 11], [-2, 9], [-13, 13]], "#ffffff", 2.4); oval(c, 1, -1, 7.5, 7.5, "#ffb52e", 1.6); }) },
  { // MIDNIGHT RUN: a crescent moon
    behind: (c) => { c.beginPath(); c.arc(0, -68, 33, -0.5, Math.PI + 0.5); c.arc(0, -88, 29.3, Math.PI - 0.14, 0.14, true); c.closePath(); c.fillStyle = "#ffe9a0"; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); },
    paint: (c) => { for (const [x, y, r] of [[-34, 18, 6], [33, 20, 5], [-14, -36, 4], [26, 34, 3.4]]) at(c, x, y, 0, () => poly(c, ring(4, r, r * 0.3), "#ffe9a0", 0)); } },
  { // MOONLESS BAY: carries its own lamp, like the fish down there
    behind: (c) => line(c, [[0, -40], [-4, -72], [16, -88], [36, -74]], "#10241f", 7),
    front: (c) => { c.save(); c.shadowColor = "#7dffea"; c.shadowBlur = 22; oval(c, 38, -66, 12, 12, "#b8fff4", 2.4); c.restore(); oval(c, 35, -69, 4, 4, "#ffffff", 0); both((d) => { for (let i = 0; i < 3; i++) oval(c, d * (40 - i * 5), 6 + i * 9, 2.6, 2.6, "#7dffea", 0); }); } },
  { // THE WITCHING HOUR: the hat
    front: (c) => { poly(c, [[-26, -44], [-8, -84], [14, -98], [12, -80], [27, -44]], "#2a1c44", 3); c.beginPath(); c.ellipse(0, -43, 54, 10, 0, 0, Math.PI * 2); c.fillStyle = "#2a1c44"; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); poly(c, [[-25, -56], [25, -56], [28, -46], [-28, -46]], "#7ddc3f", 2); poly(c, [[-7, -58], [7, -58], [7, -44], [-7, -44]], "#ffd23a", 2.4); } },
  { // LAST LIGHT: a lighthouse lamp between the eyes
    behind: (c) => both((d) => { c.save(); c.globalAlpha = 0.55; poly(c, [[0, -50], [d * 68, -92], [d * 68, -46]], "#ffe98a", 0); c.restore(); }),
    front: (c) => { poly(c, [[-13, -40], [-13, -62], [13, -62], [13, -40]], "#fff3b0", 2.6); poly(c, [[-17, -62], [0, -80], [17, -62]], "#c23b3b", 2.6); line(c, [[0, -61], [0, -41]], INK, 2); poly(c, [[-18, -42], [18, -42], [15, -34], [-15, -34]], "#c23b3b", 2.4); } },
  { // SOURPUSS HARBOR: an anchor on the brow and chains
    front: (c) => { both((d) => { for (let i = 0; i < 6; i++) { c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.ellipse(d * (45 - i * 3.4), -22 + i * 11, i % 2 ? 3 : 5, 6.5, 0, 0, Math.PI * 2); c.stroke(); c.strokeStyle = "#ffd76a"; c.lineWidth = 2.6; c.stroke(); } }); const an = () => { c.beginPath(); c.arc(0, -82, 6, 0, Math.PI * 2); c.moveTo(0, -76); c.lineTo(0, -34); c.moveTo(-14, -66); c.lineTo(14, -66); c.moveTo(-24, -52); c.quadraticCurveTo(-18, -32, 0, -33); c.quadraticCurveTo(18, -32, 24, -52); c.stroke(); }; c.strokeStyle = INK; c.lineWidth = 11; an(); c.strokeStyle = "#ffd76a"; c.lineWidth = 6; an(); } },
  { // GRUMPY GULCH: a cowboy hat
    front: (c) => { poly(c, [[-28, -46], [-25, -82], [-10, -88], [0, -80], [10, -88], [25, -82], [28, -46]], "#8a5a30", 3); poly(c, [[-66, -58], [-50, -46], [-28, -52], [28, -52], [50, -46], [66, -58], [54, -34], [0, -36], [-54, -34]], "#a26c3c", 3); poly(c, [[-27, -60], [27, -60], [28, -52], [-28, -52]], "#d6203a", 1.8); at(c, 0, -56, 0, () => poly(c, ring(5, 9, 4), "#ffd23a", 1.8)); } },
  { // THE LONG FROWN: a moustache that never ends
    front: (c) => both((d) => { c.beginPath(); c.moveTo(0, 12); c.quadraticCurveTo(d * 24, 4, d * 42, 20); c.quadraticCurveTo(d * 56, 38, d * 52, 74); c.quadraticCurveTo(d * 42, 44, d * 28, 28); c.quadraticCurveTo(d * 12, 20, 0, 22); c.closePath(); c.fillStyle = "#d8d3c8"; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke(); }) },
  {}, // THE KING'S TEATIME: he has the crown
];

function warFace(c, key, mood, n) {
  const look = LOOKS[n] ?? {};
  const own = WAR[key];
  const [tint, k] = REGION_METAL[Math.floor(n / 4)] ?? ["#000000", 0];
  const { plate, dark, light } = look.metal ?? { plate: mix(own.plate, tint, k), dark: mix(own.dark, tint, k * 0.7), light: mix(own.light, tint, k * 0.8) };
  const { eye, planks, crown, mum } = own;
  if (crown) {
    poly(c, [[-40, -34], [-50, -78], [-27, -56], [-15, -84], [0, -60], mood > 1 ? [6, -62] : [15, -84], mood > 1 ? [16, -52] : [27, -56], mood ? [34, -54] : [50, -78], [40, -34]], "#f2b632", 3);
    line(c, [[-40, -42], [40, -42]], "#9b6a10", 3);
    for (const x of [-24, 0, 24]) poly(c, [[x, -58], [x + 5, -50], [x, -42], [x - 5, -50]], "#d6203a", 1.4);
  }
  if (mum) { // iron curls, a bun, and knitting needles through it
    line(c, [[-34, -92], [30, -54]], "#dfe5ec", 5); line(c, [[34, -92], [-30, -54]], "#dfe5ec", 5);
    oval(c, 0, -68, 22, 17, "#8d94a1", 2.4);
    for (const [x, y, r] of [[-48, -14, 13], [48, -14, 13], [-46, -36, 15], [46, -36, 15], [-26, -52, 16], [26, -52, 16], [0, -54, 15]]) {
      oval(c, x, y, r, r, "#8d94a1", 2.2);
      c.strokeStyle = "#565d6a"; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r * 0.55, 0.4, 4.8); c.stroke();
    }
  }
  look.behind?.(c);
  poly(c, SHAPE, plate, 3);
  c.save();
  c.beginPath(); SHAPE.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.clip();
  poly(c, [[14, -60], [60, -60], [60, 60], [0, 60], [22, 10]], "rgba(0,0,0,0.22)", 0); // the side in shade
  if (planks) for (const x of [-30, -15, 0, 15, 30]) line(c, [[x, -50], [x, 60]], dark, 2);
  poly(c, [[-44, -36], [-20, -44], [-12, -40], [-42, -28]], light, 0);
  look.paint?.(c);
  // the eyes: slits under a heavy brow
  for (const d of [-1, 1]) {
    poly(c, [[d * 5, 3], [d * 9, -10], [d * 46, -27], [d * 45, -6], [d * 24, 8]], "#0c0a0d", 0);
    const out = mood === 2 && d === 1; // one eye shot out
    if (out) { line(c, [[16, -8], [30, 2]], "#ff8a2e", 2.4); line(c, [[32, -14], [22, 3]], "#ffd24a", 1.8); continue; }
    c.save(); c.shadowColor = eye; c.shadowBlur = 9;
    poly(c, [[d * 10, 0], [d * 13, -7], [d * 41, -19], [d * 38, -6], [d * 23, 3]], mood && d === 1 ? "#8a3a2a" : eye, 0);
    c.restore();
    poly(c, [[d * 21, -10], [d * 25, -11], [d * 25, 1], [d * 21, 2]], "#0c0a0d", 0); // a cat's pupil
  }
  for (const d of [-1, 1]) poly(c, [[d * 2, 2], [d * 4, -14], [d * 50, -40], [d * 52, -25], [d * 12, -8]], dark, 2); // brow
  poly(c, [[-6, -12], [6, -12], [8, 12], [0, 17], [-8, 12]], light, 1.8); // nose plate
  line(c, [[-3, 12], [-5, 8]], INK, 2.4); line(c, [[3, 12], [5, 8]], INK, 2.4);
  // the mouth: a snarl full of teeth, opening wider as it goes
  const open = [0, 2, 6][mood];
  const top = (x) => 19 + (x * x) / 260 - 0.0000022 * x ** 4;
  const low = (x) => 45 + open - (x * x) / 58;
  const xs = [-37, -28, -19, -10, 0, 10, 19, 28, 37];
  poly(c, [...xs.map((x) => [x, top(x) - (Math.abs(x) > 30 ? 4 : 0)]), ...xs.slice(1, -1).reverse().map((x) => [x, low(x)])], mum ? "#c4123f" : "#1a0508", mum ? 8 : 5);
  if (mum) poly(c, [...xs.slice(1, -1).map((x) => [x, top(x) + 1]), ...xs.slice(1, -1).reverse().map((x) => [x, low(x) - 1])], "#1a0508", 0);
  const gone = [[], [3, 9], [1, 3, 4, 8, 9, 11]][mood];
  let t = 0;
  for (let x = -30; x < 29; x += 10) {
    const m = x + 5;
    if (!gone.includes(t++)) poly(c, [[x, top(x)], [x + 10, top(x + 10)], [m, Math.min(top(m) + 13, low(m) - 1)]], "#f4ecd2", 1.4);
    if (Math.abs(m) < 24 && !gone.includes(t + 5)) poly(c, [[x + 1, low(x + 1)], [x + 9, low(x + 9)], [m, low(m) - 10]], "#d9cda6", 1.4);
  }
  for (const [x, y] of [[-43, 2], [43, 2], [-37, 14], [37, 14], [-28, -37], [28, -37]]) oval(c, x, y, 2.4, 2.4, light, 1.2); // rivets
  if (mood) {
    line(c, [[-14, -46], [-18, -32], [-10, -24], [-16, -14]], "#0c0a0d", 3);
    line(c, [[48, 4], [36, 8], [38, 16], [28, 18]], "#0c0a0d", 3);
  }
  if (mood === 2) {
    poly(c, [[52, -46], [22, -50], [26, -36], [36, -34], [34, -24], [54, -20]], "#1c1012", 2.4); // a corner torn off, burning inside
    poly(c, [[50, -42], [32, -44], [36, -38], [44, -34], [44, -28], [52, -26]], "#ff7a2e", 0);
    line(c, [[-50, 8], [-40, 4], [-38, 16], [-28, 22], [-30, 34]], "#0c0a0d", 3.4);
    line(c, [[-48, 9], [-39, 6]], "#ff8a2e", 1.6);
  }
  c.restore();
  poly(c, SHAPE, "rgba(0,0,0,0)", 3);
  if (mum) for (const d of [-1, 1]) { // her glasses, with a lens gone at the end
    c.strokeStyle = "#ffd9e8"; c.lineWidth = 3.6;
    c.beginPath(); c.moveTo(d * 7, 2); c.lineTo(d * 10, -13); c.lineTo(d * 58, -34); c.lineTo(d * 48, 2); c.lineTo(d * 24, 11); c.closePath(); c.stroke();
    if (mood && d === 1) line(c, [[18, -12], [30, -4], [26, 6], [44, -8]], "#ffffff", 1.8);
  }
  look.front?.(c);
}

// One face as a picture of its own. n: the mission (from 0); none for the extra one. → the picture's name
function picture(scene, key, w, h, draw) {
  if (!scene.textures.exists(key)) {
    const t = scene.textures.createCanvas(key, w * 2, h * 2);
    const c = t.getContext();
    c.scale(2, 2);
    c.translate(w / 2, h / 2);
    c.lineJoin = c.lineCap = "round";
    draw(c);
    t.refresh();
  }
  return key;
}
export const FACE_MIDDLE = 124 / 220; // where the plate's middle is in the picture
export const facePic = (scene, boss, n, mood = 0) => picture(scene, `face-${boss}-${n}-${mood}`, 170, 220, (c) => { c.translate(0, 14); c.scale(1.2, 1.2); warFace(c, boss, mood, n); });

// A medal is the face you took off that mission's boss, mounted in gold.
export const medalPic = (scene, boss, n) => picture(scene, `medal-${n}`, 92, 116, (c) => {
  poly(c, [[-34, -56], [-12, -56], [10, -14], [-12, -4]], "#2f6fd6", 3);
  poly(c, [[34, -56], [12, -56], [-10, -14], [12, -4]], "#e63946", 3);
  oval(c, 0, 12, 43, 43, "#ffd23a", 3); // the gold
  oval(c, 0, 12, 35, 35, "#b87a0c", 1.6);
  for (let i = 0; i < 16; i++) oval(c, Math.cos(i * 0.3927) * 39, 12 + Math.sin(i * 0.3927) * 39, 2.2, 2.2, "#fff3b0", 0);
  c.translate(0, 12);
  c.scale(0.6, 0.6);
  warFace(c, boss, 1, n);
});

// The damaged faces of other missions aren't needed any more.
export function dropFaces(scene, n) {
  for (const key of scene.textures.getTextureKeys()) if (/^face-.*-[12]$/.test(key) && !key.includes(`-${n}-`)) scene.textures.remove(key);
}
export { warFace };
