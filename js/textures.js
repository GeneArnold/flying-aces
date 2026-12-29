// Stand-in art: every picture is drawn here on a canvas, at twice its size on screen (so sprites are
// shown at scale 0.5). A real picture loaded under the same key replaces its drawing.
// Planes and ships are drawn nose up. "x-sh" is x's shadow, "x-wreck" is a burnt-out ship.
import { warFace } from "./faces.js";
import { H, W } from "./ui.js";

export const INK = "#14202b";
export const SEAS = {
  blue: ["#1f66ad", "#2f7cc4", "#174f8c"],
  teal: ["#168a96", "#2aa7ad", "#0f6d7b"],
  storm: ["#3c5468", "#4d687d", "#2c4153"],
  sunset: ["#b3563f", "#d5764f", "#8b3f3c"],
  ice: ["#5d9fc0", "#8cc6dd", "#3f7fa3"],
  ember: ["#5a2a35", "#7d3a3c", "#3d1a27"],
  night: ["#132347", "#1d3360", "#0c1833"],
};

function make(scene, key, w, h, draw) {
  if (scene.textures.exists(key)) return;
  const t = scene.textures.createCanvas(key, w * 2, h * 2);
  const c = t.getContext();
  c.scale(2, 2);
  c.translate(w / 2, h / 2);
  c.lineJoin = c.lineCap = "round";
  draw(c);
  t.refresh();
}

// The same picture in one flat colour: solid for a shadow, see-through for burnt paint.
function recolour(scene, from, key, colour, mode) {
  if (scene.textures.exists(key)) return;
  const src = scene.textures.get(from).getSourceImage();
  const t = scene.textures.createCanvas(key, src.width, src.height);
  const c = t.getContext();
  c.drawImage(src, 0, 0);
  c.globalCompositeOperation = mode;
  c.fillStyle = colour;
  c.fillRect(0, 0, src.width, src.height);
  t.refresh();
}

export function poly(c, points, fill, line = 2) {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  if (line) { c.strokeStyle = INK; c.lineWidth = line; c.stroke(); }
}
export function oval(c, x, y, rx, ry, fill, line = 2) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
  if (line) { c.strokeStyle = INK; c.lineWidth = line; c.stroke(); }
}
function box(c, x, y, w, h, r, fill, line = 2) {
  c.beginPath();
  c.roundRect(x - w / 2, y - h / 2, w, h, r);
  c.fillStyle = fill;
  c.fill();
  if (line) { c.strokeStyle = INK; c.lineWidth = line; c.stroke(); }
}

// Everything of theirs is drawn nose up but flies nose down, so faces go on upside down here.
let bare = false; // for the wreck, once its face is off
function bolt(c, key, x, y, size) {
  if (bare) return;
  c.save();
  c.translate(x, y);
  c.rotate(Math.PI);
  c.scale(size / 100, size / 100);
  warFace(c, key, 0);
  c.restore();
}

function propeller(c, x, y, r) {
  oval(c, x, y, r, 3, "rgba(255,255,255,0.45)", 0);
  oval(c, x, y, r * 0.55, 1.6, "rgba(255,255,255,0.6)", 0);
  oval(c, x, y, 2.6, 3.4, "#e8e8e8", 1.2);
}

// One plane from above. s: half the wingspan, l: half the length.
function plane(c, { s, l, wing, dark, body, nose, tip, badge, engines = [] }) {
  const wy = -l * 0.12;
  poly(c, [[-l * 0.36, l * 0.72], [0, l * 0.58], [l * 0.36, l * 0.72], [l * 0.34, l * 0.9], [0, l * 0.86], [-l * 0.34, l * 0.9]], wing);
  const half = (d) => [[0, wy - l * 0.2], [d * s * 0.86, wy - l * 0.1], [d * s, wy + l * 0.04], [d * s * 0.9, wy + l * 0.16], [0, wy + l * 0.3]];
  for (const d of [-1, 1]) {
    poly(c, half(d), wing);
    // the back edge in shade, and a coloured tip
    poly(c, [[0, wy + l * 0.14], [d * s * 0.93, wy + l * 0.07], [d * s * 0.9, wy + l * 0.15], [0, wy + l * 0.28]], dark, 0);
    poly(c, [[d * s * 0.78, wy - l * 0.11], [d * s * 0.86, wy - l * 0.1], [d * s, wy + l * 0.04], [d * s * 0.9, wy + l * 0.16], [d * s * 0.78, wy + l * 0.18]], tip, 1.2);
  }
  for (const x of engines) {
    box(c, x, wy - l * 0.14, l * 0.2, l * 0.5, l * 0.08, body, 1.8);
    propeller(c, x, wy - l * 0.42, l * 0.28);
  }
  // the body, narrowing to the tail
  const b = l * 0.17;
  c.beginPath();
  c.moveTo(-b * 0.8, -l * 0.82);
  c.quadraticCurveTo(0, -l * 1.02, b * 0.8, -l * 0.82);
  c.quadraticCurveTo(b * 1.35, -l * 0.1, b * 0.35, l * 0.9);
  c.lineTo(-b * 0.35, l * 0.9);
  c.quadraticCurveTo(-b * 1.35, -l * 0.1, -b * 0.8, -l * 0.82);
  c.closePath();
  c.fillStyle = body;
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = "rgba(0,0,0,0.18)";
  c.fillRect(b * 0.25, -l, b * 2, l * 2);
  c.fillStyle = nose;
  c.fillRect(-b * 2, -l * 1.1, b * 4, l * 0.42);
  c.restore();
  c.strokeStyle = INK;
  c.lineWidth = 2;
  c.stroke();
  oval(c, 0, -l * 0.18, b * 0.62, l * 0.2, "#9fe0ff", 1.6);
  oval(c, -b * 0.18, -l * 0.26, b * 0.18, l * 0.07, "#ffffff", 0);
  poly(c, [[-1.6, l * 0.5], [1.6, l * 0.5], [2, l * 0.96], [-2, l * 0.96]], tip, 1.2);
  if (!engines.length) propeller(c, 0, -l * 0.95, l * 0.4);
  if (badge) for (const d of [-1, 1]) badge(c, d * s * 0.54, wy + l * 0.04);
}

function hull(c, w, h, colour, deck) {
  const path = (k) => {
    c.beginPath();
    c.moveTo(0, -h / 2 * k);
    c.quadraticCurveTo(w / 2 * k, -h * 0.3, w / 2 * k, -h * 0.12);
    c.lineTo(w / 2 * k, h * 0.4 * k);
    c.quadraticCurveTo(w * 0.42 * k, h / 2 * k, 0, h / 2 * k);
    c.quadraticCurveTo(-w * 0.42 * k, h / 2 * k, -w / 2 * k, h * 0.4 * k);
    c.lineTo(-w / 2 * k, -h * 0.12);
    c.quadraticCurveTo(-w / 2 * k, -h * 0.3, 0, -h / 2 * k);
    c.closePath();
  };
  path(1);
  c.fillStyle = colour;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 2.4;
  c.stroke();
  c.save();
  path(0.86);
  c.clip();
  c.fillStyle = deck;
  c.fillRect(-w, -h, w * 2, h * 2);
  c.strokeStyle = "rgba(0,0,0,0.16)";
  c.lineWidth = 1;
  for (let y = -h / 2; y < h / 2; y += 7) { c.beginPath(); c.moveTo(-w, y); c.lineTo(w, y); c.stroke(); }
  c.restore();
}

function blob(c, points, k, fill, rough) {
  c.beginPath();
  const n = points.length;
  for (let i = 0; i <= n; i++) {
    const [a, b] = [points[i % n], points[(i + 1) % n]];
    const mid = [((a[0] + b[0]) / 2) * k, ((a[1] + b[1]) / 2) * k];
    if (i === 0) c.moveTo(...mid);
    else c.quadraticCurveTo(a[0] * k, a[1] * k, ...mid);
  }
  c.fillStyle = fill;
  c.fill();
  if (rough) { c.strokeStyle = rough; c.lineWidth = 2; c.stroke(); }
}

export function makeTextures(scene) {
  const rnd = new Phaser.Math.RandomDataGenerator(["pilot"]);
  const T = (key, w, h, draw) => make(scene, key, w, h, draw);

  // ---- planes ----
  T("hero", 92, 84, (c) => plane(c, {
    s: 43, l: 38, wing: "#f2b632", dark: "#cf8d1c", body: "#2f6fd6", nose: "#e63946", tip: "#e63946",
    badge: (c2, x, y) => { oval(c2, x, y, 6.5, 6.5, "#2f6fd6", 1.2); oval(c2, x, y, 3, 3, "#ffffff", 0); },
  }));
  T("hummingbird", 76, 80, (c) => plane(c, { s: 31, l: 36, wing: "#3fb68b", dark: "#2a8565", body: "#e0457b", nose: "#ffffff", tip: "#ffffff" }));
  T("bathtub", 108, 88, (c) => {
    plane(c, { s: 51, l: 40, wing: "#e9eef2", dark: "#b9c4cc", body: "#ffffff", nose: "#5bb8e8", tip: "#5bb8e8", engines: [-25, 25] });
    for (const [x, y, k] of [[-8, 14, 5], [7, 18, 6], [-2, 22, 4], [9, 9, 3.5]]) oval(c, x, y, k, k, "#bfe9ff", 1); // bubbles
  });
  T("porcupine", 96, 84, (c) => {
    for (const d of [-1, 1]) for (let i = 0; i < 5; i++) poly(c, [[d * (9 + i * 7), -10], [d * (15 + i * 7), -28 + i * 2.5], [d * (14 + i * 7), -8]], "#f3ead8", 1.2);
    plane(c, { s: 43, l: 37, wing: "#8a5a2b", dark: "#65401d", body: "#b07a3f", nose: "#2b1d14", tip: "#f3ead8" });
  });
  T("thunderbox", 104, 90, (c) => {
    plane(c, { s: 49, l: 41, wing: "#3a3f55", dark: "#272b3d", body: "#525a7a", nose: "#ffd23a", tip: "#ffd23a", engines: [-22, 22] });
    for (const d of [-1, 1]) { c.save(); c.translate(d * 36, -4); poly(c, [[2, -8], [-5, 1], [-1, 1], [-3, 8], [5, -2], [1, -2]], "#ffd23a", 1); c.restore(); }
  });
  T("wingman", 54, 50, (c) => plane(c, { s: 25, l: 22, wing: "#f2b632", dark: "#cf8d1c", body: "#2f6fd6", nose: "#ffffff", tip: "#e63946" }));
  T("scout", 58, 54, (c) => plane(c, { s: 27, l: 24, wing: "#7f8f78", dark: "#647360", body: "#94a48c", nose: "#4b574a", tip: "#4b574a" }));
  T("red", 58, 54, (c) => plane(c, { s: 27, l: 24, wing: "#d8402f", dark: "#a92c20", body: "#ef6a4d", nose: "#ffd24a", tip: "#ffd24a" }));
  T("ace", 72, 66, (c) => plane(c, { s: 34, l: 30, wing: "#6a4b8f", dark: "#4f3570", body: "#8a67b3", nose: "#2b1d3d", tip: "#ff9a3c" }));
  T("stinger", 58, 62, (c) => plane(c, { s: 24, l: 29, wing: "#1f2a30", dark: "#11181c", body: "#f2d13c", nose: "#1f2a30", tip: "#f2d13c" }));
  // a floating mine: spikes all round, and a red light in the middle
  T("mine", 76, 76, (c) => {
    for (let i = 0; i < 8; i++) {
      c.save(); c.rotate((i * Math.PI) / 4);
      poly(c, [[-5, -22], [-2.5, -34], [2.5, -34], [5, -22]], "#8a95a3", 1.8);
      c.restore();
    }
    oval(c, 0, 0, 25, 25, "#3d4756", 2.4);
    c.beginPath(); c.arc(0, 0, 20, Math.PI * 1.05, Math.PI * 1.6); c.strokeStyle = "#8794a8"; c.lineWidth = 4; c.stroke();
    box(c, 0, 0, 46, 7, 1, "#f2b632", 1.4);
    for (const x of [-16, -8, 8, 16]) poly(c, [[x - 3, 3], [x, -3], [x + 3, -3], [x, 3]], INK, 0);
    oval(c, 0, 0, 10, 10, "#1c222c", 2);
    oval(c, 0, 0, 6.5, 6.5, "#ff3b3b", 0);
    oval(c, -2, -2, 2.2, 2.2, "#ffd0d0", 0);
  });
  // a boss, with and without its face
  const B = (key, w, h, draw) => { T(key, w, h, draw); bare = true; T(key + "-bare", w, h, draw); bare = false; };
  B("king", 420, 190, (c) => {
    plane(c, { s: 205, l: 88, wing: "#4a3a7a", dark: "#33265a", body: "#5d4a96", nose: "#f2b632", tip: "#f2b632", engines: [-124, -74, 74, 124] });
    for (const d of [-1, 1]) poly(c, [[d * 160, 0], [d * 24, -8], [d * 24, 4], [d * 160, 10]], "#f2b632", 1.6);
    bolt(c, "king", 0, -20, 86);
  });
  T("bomber", 150, 100, (c) => plane(c, { s: 72, l: 46, wing: "#66785f", dark: "#4d5c48", body: "#7e9175", nose: "#9fe0ff", tip: "#b8452f", engines: [-46, -22, 22, 46] }));
  B("barn", 340, 170, (c) => {
    plane(c, { s: 166, l: 80, wing: "#a5402f", dark: "#7f2e22", body: "#b94f3a", nose: "#f3ead8", tip: "#f3ead8", engines: [-134, -86, -34, 34, 86, 134] });
    // barn doors on the wings
    for (const x of [-60, 60]) {
      box(c, x, -4, 26, 24, 2, "#f3ead8", 1.6);
      c.strokeStyle = "#a5402f";
      c.lineWidth = 2.4;
      c.beginPath(); c.moveTo(x - 10, -13); c.lineTo(x + 10, 5); c.moveTo(x + 10, -13); c.lineTo(x - 10, 5); c.stroke();
    }
    bolt(c, "barn", 0, -34, 76);
  });
  B("windbag", 160, 330, (c) => {
    for (const d of [-1, 1]) poly(c, [[d * 20, 100], [d * 66, 128], [d * 66, 156], [d * 14, 146]], "#8b3f8f");
    const g = c.createLinearGradient(-60, 0, 60, 0);
    g.addColorStop(0, "#b9a3c9"); g.addColorStop(0.35, "#e2d3ea"); g.addColorStop(1, "#7f668f");
    oval(c, 0, 0, 58, 156, g, 2.6);
    c.strokeStyle = "rgba(20,32,43,0.3)";
    c.lineWidth = 1.6;
    for (const k of [0.36, 0.72]) { c.beginPath(); c.ellipse(0, 0, 58 * k, 156, 0, 0, Math.PI * 2); c.stroke(); }
    poly(c, [[-4, 90], [4, 90], [5, 160], [-5, 160]], "#8b3f8f");
    box(c, 0, -20, 26, 58, 12, "#6b4a35");
    bolt(c, "windbag", 0, -96, 82);
  });

  // ---- ships and guns ----
  const seaGun = (c, x, y, r) => { oval(c, x, y, r, r, "#5b6670", 1.8); oval(c, x, y, r * 0.55, r * 0.55, "#7b8791", 1.2); };
  T("gunboat", 44, 92, (c) => {
    hull(c, 34, 86, "#5d6a74", "#a98a5e");
    box(c, 0, 14, 18, 22, 4, "#8b98a3");
    box(c, 0, 7, 14, 5, 2, "#9fe0ff", 1.2);
    seaGun(c, 0, -14, 7);
  });
  T("destroyer", 60, 176, (c) => {
    hull(c, 48, 168, "#55636e", "#9b8059");
    box(c, 0, 8, 26, 46, 5, "#8b98a3");
    box(c, 0, -8, 20, 7, 2, "#9fe0ff", 1.2);
    oval(c, 0, 10, 6, 6, "#2b333a", 1.4);
    oval(c, 0, 25, 6, 6, "#2b333a", 1.4);
    seaGun(c, 0, -40, 9);
    seaGun(c, 0, 52, 9);
  });
  const submarine = (c, w, h, colour, light) => {
    box(c, 0, h * 0.4, w * 1.7, h * 0.06, 3, colour, 1.8);
    oval(c, 0, 0, w / 2, h / 2, colour, 2.4);
    c.save(); c.beginPath(); c.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2); c.clip();
    c.fillStyle = light; c.fillRect(-w * 0.18, -h / 2, w * 0.36, h);
    c.strokeStyle = "rgba(0,0,0,0.2)"; c.lineWidth = 1.2;
    for (let y = -h / 2; y < h / 2; y += h / 14) { c.beginPath(); c.moveTo(-w, y); c.lineTo(w, y); c.stroke(); }
    c.restore();
    box(c, 0, h * 0.03, w * 0.42, h * 0.2, w * 0.2, colour, 2);
    oval(c, 0, -h * 0.02, w * 0.1, w * 0.1, "#9fe0ff", 1.4);
  };
  T("sub", 60, 136, (c) => { submarine(c, 32, 126, "#3f6b5c", "#5b8c79"); seaGun(c, 0, -30, 6); });
  B("soggy", 170, 340, (c) => {
    submarine(c, 94, 326, "#3b6e63", "#58948a");
    for (const [x, y] of [[-30, -60], [28, -20], [-26, 70], [30, 92], [22, -96]]) oval(c, x, y, 7, 6, "#8fbf5a", 1.2); // seaweed
    bolt(c, "soggy", 0, -118, 58);
  });
  B("trolley", 150, 350, (c) => {
    hull(c, 132, 342, "#5a4a66", "#7a7f86");
    c.setLineDash([14, 10]);
    c.strokeStyle = "#ffffff"; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-12, -120); c.lineTo(-12, 140); c.stroke();
    c.setLineDash([]);
    for (const [x, y] of [[-14, -60], [-14, 0], [-14, 60]]) { c.save(); c.translate(x, y); c.scale(0.8, 0.8); plane(c, { s: 25, l: 22, wing: "#7f8f78", dark: "#647360", body: "#94a48c", nose: "#4b574a", tip: "#4b574a" }); c.restore(); }
    box(c, 44, 10, 26, 72, 6, "#a9b5bf"); // the bridge, with a teapot on top
    oval(c, 44, 0, 12, 12, "#f3ead8", 2);
    oval(c, 44, 0, 4, 4, "#e63946", 1.2);
    poly(c, [[44, -10], [38, -24], [44, -26], [49, -11]], "#f3ead8", 1.8);
    bolt(c, "trolley", 0, -112, 70);
  });
  B("duchess", 130, 350, (c) => {
    hull(c, 112, 342, "#7c4433", "#a98a5e");
    // rust streaks
    c.fillStyle = "rgba(180,84,40,0.45)";
    for (let i = 0; i < 16; i++) c.fillRect(rnd.between(-44, 40), rnd.between(-110, 130), rnd.between(3, 9), rnd.between(10, 34));
    box(c, 0, 8, 54, 86, 8, "#8b98a3");
    box(c, 0, -16, 40, 12, 3, "#9fe0ff", 1.6);
    box(c, 0, 8, 34, 22, 5, "#a9b5bf");
    oval(c, 0, 30, 11, 11, "#2b333a");
    bolt(c, "duchess", 0, -110, 62);
    c.strokeStyle = "#e63946";
    c.lineWidth = 3;
    c.beginPath(); c.moveTo(-14, -140); c.lineTo(14, -140); c.stroke();
  });
  T("bunker", 60, 60, (c) => {
    oval(c, 0, 0, 25, 25, "#b8a16f");
    for (let i = 0; i < 10; i++) oval(c, Math.cos(i * 0.628) * 21, Math.sin(i * 0.628) * 21, 6, 5, "#d9c48f", 1.2);
    seaGun(c, 0, 0, 12);
  });
  T("barrel", 12, 40, (c) => { box(c, 0, -8, 6, 22, 2, "#3b454d", 1.6); box(c, 0, -17, 8, 4, 1, "#2b333a", 1); });
  T("biggun", 44, 60, (c) => {
    for (const x of [-6, 6]) box(c, x, -16, 6, 26, 2, "#3b454d", 1.8);
    box(c, 0, 2, 28, 24, 7, "#74818c", 2);
    oval(c, 0, 3, 6, 6, "#e63946", 1.4);
  });

  // ---- shots, drops and bits ----
  T("shot", 10, 26, (c) => { oval(c, 0, 0, 3.6, 11, "#ff9a1f", 0); oval(c, 0, -2, 2, 8, "#fff6c2", 0); });
  T("orb", 22, 22, (c) => { oval(c, 0, 0, 10, 10, "rgba(255,60,110,0.35)", 0); oval(c, 0, 0, 7.5, 7.5, "#ff2e63", 1.4); oval(c, 0, 0, 3.6, 3.6, "#fff0f4", 0); });
  T("bubble", 120, 120, (c) => {
    const g = c.createRadialGradient(0, 0, 30, 0, 0, 56);
    g.addColorStop(0, "rgba(160,225,255,0.05)"); g.addColorStop(1, "rgba(160,225,255,0.5)");
    oval(c, 0, 0, 56, 56, g, 0);
    c.strokeStyle = "rgba(255,255,255,0.9)"; c.lineWidth = 3;
    c.beginPath(); c.arc(0, 0, 56, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(0, 0, 44, Math.PI * 1.1, Math.PI * 1.45); c.stroke();
  });
  T("bit", 12, 12, (c) => oval(c, 0, 0, 5, 5, "#ffffff", 0));
  // an explosion in four hard-edged steps, like the old arcade boards
  const star = (c, points, r, inner, turn, fill, line) => poly(c, Array.from({ length: points * 2 }, (_, i) => {
    const a = turn + (i * Math.PI) / points;
    const far = i % 2 ? r * inner : r * (0.86 + 0.14 * Math.sin(i * 2.4));
    return [Math.cos(a) * far, Math.sin(a) * far];
  }), fill, line);
  T("boom0", 100, 100, (c) => { star(c, 8, 24, 0.6, 0, "#ffb02e", 2); star(c, 8, 16, 0.65, 0.2, "#ffffff", 0); });
  T("boom1", 100, 100, (c) => { star(c, 10, 40, 0.68, 0.1, "#e8402a", 2.4); star(c, 10, 31, 0.68, 0.3, "#ffa52e", 0); star(c, 8, 20, 0.65, 0, "#fff3b0", 0); });
  T("boom2", 100, 100, (c) => { star(c, 11, 47, 0.76, 0.3, "#a82a22", 2.4); star(c, 11, 37, 0.72, 0, "#f0702a", 0); star(c, 9, 20, 0.6, 0.4, "#ffd24a", 0); });
  T("boom3", 100, 100, (c) => { for (const [x, y, r] of [[-26, -14, 10], [20, -26, 8], [28, 12, 11], [-10, 28, 9], [-32, 16, 6], [2, -4, 7]]) { c.save(); c.translate(x, y); star(c, 7, r, 0.75, x, "#5b3a3a", 1.8); star(c, 7, r * 0.55, 0.75, y, "#c9502a", 0); c.restore(); } });
  T("puff", 40, 40, (c) => {
    const g = c.createRadialGradient(0, 0, 2, 0, 0, 19);
    g.addColorStop(0, "rgba(255,255,255,0.95)"); g.addColorStop(0.6, "rgba(255,255,255,0.6)"); g.addColorStop(1, "rgba(255,255,255,0)");
    oval(c, 0, 0, 19, 19, g, 0);
  });
  T("coin", 24, 24, (c) => { oval(c, 0, 0, 10, 10, "#f5b921", 1.8); oval(c, 0, 0, 6.5, 6.5, "#ffdf6b", 0); box(c, 0, 0, 3, 8, 1, "#d08f10", 0); });
  T("chute", 44, 54, (c) => {
    c.strokeStyle = "#e8e8e8"; c.lineWidth = 1;
    for (const x of [-17, -6, 6, 17]) { c.beginPath(); c.moveTo(x, -8); c.lineTo(0, 14); c.stroke(); }
    c.beginPath(); c.arc(0, -6, 19, Math.PI, 0); c.closePath(); c.fillStyle = "#ffffff"; c.fill();
    c.save(); c.clip(); c.fillStyle = "#ff8a3c"; c.fillRect(-13, -30, 8, 30); c.fillRect(5, -30, 8, 30); c.restore();
    c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke();
    box(c, 0, 18, 9, 10, 3, "#66785f", 1.4);
    oval(c, 0, 11, 4.4, 4.4, "#f2d13c", 1.2);
  });
  const crate = (key, colour, draw) => T(key, 50, 50, (c) => {
    oval(c, 0, 0, 22, 22, "rgba(255,255,255,0.35)", 0);
    box(c, 0, 0, 34, 34, 9, colour, 2.4);
    box(c, 0, -9, 26, 6, 3, "rgba(255,255,255,0.35)", 0);
    draw(c);
  });
  crate("drop-guns", "#e63946", (c) => { for (const x of [-7, 0, 7]) { box(c, x, 2, 4, 14, 2, "#ffe066", 1.2); } });
  crate("drop-wings", "#2f6fd6", (c) => { c.save(); c.scale(0.5, 0.5); plane(c, { s: 25, l: 24, wing: "#f2b632", dark: "#cf8d1c", body: "#ffffff", nose: "#e63946", tip: "#e63946" }); c.restore(); });
  crate("drop-repair", "#2a9d3a", (c) => { box(c, 0, 1, 20, 7, 1, "#ffffff", 0); box(c, 0, 1, 7, 20, 1, "#ffffff", 0); });
  crate("drop-bomb", "#e07a1f", (c) => bomb(c, 0, 1, 0.7));
  T("bomb", 40, 50, (c) => bomb(c, 0, 0, 1.2));

  // ---- the sea and what's on it ----
  for (const [name, [base, light, dark]] of Object.entries(SEAS)) {
    // the edges wrap round, so the picture can be tiled
    T("sea-" + name, 270, 270, (c) => {
      c.fillStyle = base;
      c.fillRect(-135, -135, 270, 270);
      for (let i = 0; i < 70; i++) {
        const [x, y, w] = [rnd.between(-135, 135), rnd.between(-135, 135), rnd.between(8, 26)];
        c.strokeStyle = i % 3 ? light : dark;
        c.globalAlpha = 0.55;
        c.lineWidth = i % 3 ? 1.6 : 2.6;
        for (const ox of [-270, 0, 270]) for (const oy of [-270, 0, 270]) {
          c.beginPath();
          c.moveTo(x + ox - w, y + oy);
          c.quadraticCurveTo(x + ox - w / 2, y + oy - 4, x + ox, y + oy);
          c.quadraticCurveTo(x + ox + w / 2, y + oy + 4, x + ox + w, y + oy);
          c.stroke();
        }
      }
      c.globalAlpha = 1;
    });
  }
  // islands: sand and palms, icebergs, or black rock with lava
  const LANDS = {
    island: ["rgba(255,255,255,0.28)", "#ecd08c", "#c9a75c", "#6aa845", "#4f8733", "#7cba52"],
    berg: ["rgba(255,255,255,0.35)", "#bfe3f0", "#8fc0d6", "#e6f6fb", "#b8dcea", "#ffffff"],
    ember: ["rgba(255,120,50,0.4)", "#4a3a3c", "#2c2022", "#33272a", "#1f1719", "#46363a"],
  };
  for (const [land, [foam, shore, shoreEdge, ground, groundEdge, top]] of Object.entries(LANDS)) for (let n = 0; n < 4; n++) {
    T(land + n, 260, 240, (c) => {
      const pts = Array.from({ length: 11 }, (_, i) => {
        const a = (i / 11) * Math.PI * 2;
        const r = rnd.between(72, 104);
        return [Math.cos(a) * r * 1.08, Math.sin(a) * r];
      });
      blob(c, pts, 1.12, foam);
      blob(c, pts, 1, shore, shoreEdge);
      blob(c, pts, 0.8, ground, groundEdge);
      blob(c, pts, 0.52, top);
      // things growing on it, except in the middle where a gun may sit
      for (let i = 0; i < 11; i++) {
        const a = i * 0.6 + n;
        const r = rnd.between(38, 70);
        const [x, y] = [Math.cos(a) * r, Math.sin(a) * r];
        if (land === "berg") {
          poly(c, [[x - 11, y + 8], [x - 2, y - 14], [x + 11, y + 8]], "#d3edf6", 1);
          poly(c, [[x - 2, y - 14], [x + 11, y + 8], [x + 1, y + 8]], "#9ccbe0", 0);
          continue;
        }
        if (land === "ember") {
          c.strokeStyle = i % 2 ? "#ff7a2e" : "#ffb347";
          c.lineWidth = 3.5;
          c.beginPath(); c.moveTo(x, y); c.lineTo(x * 1.12 + 5, y * 1.12 - 4); c.lineTo(x * 1.3, y * 1.3); c.stroke();
          continue;
        }
        oval(c, x + 6, y + 7, 15, 12, "rgba(0,0,0,0.2)", 0);
        for (let k = 0; k < 7; k++) {
          c.save(); c.translate(x, y); c.rotate(k * 0.9 + i);
          c.beginPath(); c.ellipse(8, 0, 9, 3.4, 0, 0, Math.PI * 2);
          c.fillStyle = k % 2 ? "#2f7a35" : "#3f9443"; c.fill();
          c.strokeStyle = "#1f5526"; c.lineWidth = 1; c.stroke();
          c.restore();
        }
        oval(c, x, y, 2.6, 2.6, "#8a5a2b", 1);
      }
    });
  }
  T("cloud", 260, 130, (c) => {
    for (const [x, y, r] of [[-70, 14, 38], [-28, -8, 50], [28, -4, 46], [74, 16, 34], [0, 22, 46]]) {
      const g = c.createRadialGradient(x, y, r * 0.2, x, y, r);
      g.addColorStop(0, "rgba(255,255,255,0.75)"); g.addColorStop(1, "rgba(255,255,255,0)");
      oval(c, x, y, r, r, g, 0);
    }
  });

  // ---- bosses falling apart ----
  T("hole", 64, 64, (c) => {
    star(c, 9, 29, 0.68, 0.2, "#2a1a18", 1.6);
    star(c, 9, 21, 0.66, 0.5, "#0d0a0c", 0);
    c.strokeStyle = "#ff7a2e"; c.lineWidth = 2;
    for (let i = 0; i < 5; i++) { const a = i * 1.3; c.beginPath(); c.arc(0, 0, 14 + (i % 2) * 5, a, a + 0.6); c.stroke(); }
  });
  T("shard0", 34, 26, (c) => poly(c, [[-14, -4], [-3, -10], [13, -6], [9, 3], [2, 9], [-10, 6]], "#ffffff", 2.2));
  T("shard1", 30, 30, (c) => poly(c, [[-9, -11], [6, -9], [11, 4], [-2, 11], [-5, 1]], "#ffffff", 2.2));

  // ---- the last boss ----
  B("mother", 480, 230, (c) => {
    // lace along the front of the wings
    for (const d of [-1, 1]) for (let i = 0; i < 15; i++) oval(c, d * (32 + i * 13), -29 + i * 1.2, 9, 9, "#fff4f8", 1.6);
    plane(c, { s: 230, l: 104, wing: "#d8689a", dark: "#a83f71", body: "#ee9cc0", nose: "#fff4f8", tip: "#fff4f8", engines: [-176, -124, -74, 74, 124, 176] });
    for (const d of [-1, 1]) for (const [x, y] of [[100, -8], [150, -4], [195, 0]]) { // roses
      for (let i = 0; i < 5; i++) oval(c, d * x + Math.cos(i * 1.257) * 5, y + Math.sin(i * 1.257) * 5, 4.4, 4.4, "#ffd1e3", 1);
      oval(c, d * x, y, 3.4, 3.4, "#e63946", 0.8);
    }
    for (let i = -9; i <= 9; i++) oval(c, i * 9, -26 - (81 - i * i) * 0.24, 5.4, 5.4, "#fffdf2", 1.4); // pearls
    bolt(c, "mother", 0, -8, 92);
  });
  T("slipper", 44, 66, (c) => {
    c.beginPath(); c.ellipse(0, 0, 15, 29, 0, 0, Math.PI * 2); c.fillStyle = "#b86a8f"; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
    oval(c, 0, 3, 10, 21, "#f7cfe0", 0);
    for (const [x, y] of [[-13, -8], [-9, -20], [0, -25], [9, -20], [13, -8], [-6, -10], [6, -10], [0, -15]]) oval(c, x, y, 8, 8, "#ff8fbf", 1.4);
    oval(c, 0, -14, 9, 9, "#ff8fbf", 0);
    oval(c, 0, -15, 4.5, 4.5, "#fff4f8", 1.2);
  });
  T("golden", 104, 90, (c) => {
    plane(c, { s: 49, l: 40, wing: "#ffd23a", dark: "#d99a12", body: "#ffe98a", nose: "#ff8c2e", tip: "#ffffff", badge: (c2, x, y) => star(c2, 5, 8, 0.45, -Math.PI / 2, "#ffffff", 1.2) });
    for (const [x, y] of [[-26, -9], [30, -1], [6, 20]]) poly(c, [[x, y - 5], [x + 1.4, y - 1.4], [x + 5, y], [x + 1.4, y + 1.4], [x, y + 5], [x - 1.4, y + 1.4], [x - 5, y], [x - 1.4, y - 1.4]], "#ffffff", 0);
  });
  T("crown", 44, 36, (c) => {
    poly(c, [[-17, 13], [-19, -9], [-8, 1], [0, -14], [8, 1], [19, -9], [17, 13]], "#ffd23a", 2.2);
    for (const x of [-9, 0, 9]) oval(c, x, 7, 2.6, 2.6, "#e63946", 1);
  });

  // shadows and wrecks
  for (const k of ["hero", "hummingbird", "bathtub", "porcupine", "thunderbox", "wingman", "scout", "red", "ace", "stinger", "mine", "bomber", "barn", "windbag", "king", "mother", "slipper", "golden"]) recolour(scene, k, k + "-sh", "#04121f", "source-in");
  for (const k of ["gunboat", "destroyer", "bunker", "sub"]) recolour(scene, k, k + "-wreck", "rgba(22,16,14,0.78)", "source-atop");

  // behind the menu screens (ui.js's backdrop() uses it)
  if (!scene.textures.exists("bg-title")) {
    make(scene, "bg-title", W, H, (c) => {
      const from = (key, x, y, k = 0.5, turn = 0, alpha = 1) => {
        const s = scene.textures.get(key).getSourceImage();
        c.save(); c.globalAlpha = alpha; c.translate(x, y); c.rotate(turn); c.scale(k, k);
        c.drawImage(s, -s.width / 2, -s.height / 2); c.restore();
      };
      for (const x of [-135, 135]) for (const y of [-405, -135, 135, 405]) from("sea-blue", x, y);
      from("island1", -200, -330, 0.6);
      from("island2", 220, 60, 0.6);
      from("island0", -210, 330, 0.62);
      from("cloud", 190, -250, 0.7);
      from("cloud", -120, 120, 0.8);
      const g = c.createLinearGradient(0, -H / 2, 0, H / 2);
      g.addColorStop(0, "rgba(6,20,40,0.45)"); g.addColorStop(0.5, "rgba(6,20,40,0.1)"); g.addColorStop(1, "rgba(6,20,40,0.45)");
      c.fillStyle = g;
      c.fillRect(-W / 2, -H / 2, W, H);
    });
  }
}

function bomb(c, x, y, k) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  poly(c, [[-8, 10], [8, 10], [10, 18], [-10, 18]], "#8b98a3", 1.8);
  oval(c, 0, -1, 8.5, 14, "#2b333a", 1.8);
  oval(c, -3, -5, 2, 5, "rgba(255,255,255,0.55)", 0);
  c.restore();
}
