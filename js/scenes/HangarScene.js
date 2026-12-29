// The hangar: look over the planes (parachuters unlock them) and spend coins on each one's own upgrades.
// BACK goes to the title, or to the mission card if you came from there.
import * as audio from "../audio.js";
import * as store from "../storage.js";
import { listenForGestures } from "../gestures.js";
import { UPGRADES, costsOf, planeFor } from "../rules.js";
import { arcade, H, THEME, W, backdrop, button, floatText, inside, setupCamera, sign, text } from "../ui.js";

const LEFT = { x: 20, y: 176, w: 84, h: 120 };
const RIGHT = { x: W - 104, y: 176, w: 84, h: 120 };
const PICK = { x: W / 2 - 130, y: 392, w: 260, h: 48 };
const BACK = { x: W / 2 - 80, y: H - 68, w: 160, h: 52 };
const ROW = { y: 456, h: 70 };
const price = (i) => ({ x: W - 142, y: ROW.y + i * ROW.h + 7, w: 118, h: 48 });

const upgradesOf = (p) => [p.special, ...UPGRADES]; // its own special first
const level = (p, u) => store.levelsOf(p)[u.key] ?? 0;
const nextCost = (p, u) => costsOf(p, u.key)[level(p, u)];
// Can the plane you fly get something better?
export const canBuy = () => {
  const p = planeFor(store.get("plane"));
  return upgradesOf(p).some((u) => nextCost(p, u) <= store.wallet());
};

export class HangarScene extends Phaser.Scene {
  constructor() {
    super("Hangar");
  }

  // run: the run waiting on the mission card, if that's where you came from
  create({ run } = {}) {
    setupCamera(this);
    this.run = run;
    this.planes = store.planes();
    backdrop(this);
    this.add.rectangle(0, 0, W, H, 0x000000, 0.4).setOrigin(0);
    sign(this, W / 2, 58, 300, 84);
    arcade(this, W / 2, 60, "HANGAR", 36, { color: "#ffe066" });
    this.looking = Math.max(0, this.planes.findIndex((p) => p.key === store.get("plane")));
    this.content = this.add.container(0, 0);
    button(this, BACK, 0x7d5a3c, "BACK", 26);
    this.draw();
    listenForGestures(this, {
      lockMs: 500,
      onTap: (x, y) => this.tap(x, y),
      onSwipe: (dir) => (dir === "left" ? this.look(1) : dir === "right" ? this.look(-1) : null),
    });
  }

  tap(x, y) {
    if (inside(x, y, BACK)) return this.back();
    if (inside(x, y, LEFT)) return this.look(-1);
    if (inside(x, y, RIGHT)) return this.look(1);
    if (inside(x, y, PICK)) return this.pick();
    const list = upgradesOf(this.planes[this.looking]);
    const i = list.findIndex((_, n) => inside(x, y, price(n)));
    if (i >= 0) this.buy(list[i], price(i));
  }

  back() {
    if (this.run) this.scene.start("Day", this.run);
    else this.scene.start("Title");
  }

  look(by) {
    this.looking = (this.looking + by + this.planes.length) % this.planes.length;
    audio.play("tick");
    this.draw();
  }

  pick() {
    const p = this.planes[this.looking];
    if (store.get("totals").pilots < p.pilots || store.get("plane") === p.key) return;
    store.set("plane", p.key);
    audio.play("engine");
    this.draw();
  }

  buy(u, at) {
    const p = this.planes[this.looking];
    const cost = nextCost(p, u);
    if (cost === undefined || store.get("totals").pilots < p.pilots) return;
    if (store.buy(p, u.key, cost)) audio.play("power");
    else {
      audio.play("nope");
      floatText(this, at.x - 6, at.y, `${cost - store.wallet()} MORE COINS`, "#ff9e9e", 22);
    }
    this.draw();
  }

  draw() {
    this.content.removeAll(true);
    const add = (...things) => (this.content.add(things), things[0]);
    const label = (...args) => add(text(this, ...args));
    const press = (...args) => {
      const b = button(this, ...args);
      add(b.g, b.label);
    };
    const coins = store.wallet();
    const caught = store.get("totals").pilots;
    add(this.add.image(W / 2 - 130, 134, "coin").setScale(0.75));
    label(W / 2 - 110, 134, coins.toLocaleString("en-US"), 28, { originX: 0, color: "#ffe066", strokeThickness: 5 });
    add(this.add.image(W / 2 + 44, 134, "chute").setScale(0.55));
    label(W / 2 + 64, 134, `${caught.toLocaleString("en-US")} caught`, 24, { originX: 0, strokeThickness: 5 });

    // the plane
    const p = this.planes[this.looking];
    const locked = caught < p.pilots;
    const pic = add(this.add.image(W / 2, 226, p.key).setScale(0.9));
    if (locked) pic.setTintFill(0x14202b);
    press(LEFT, 0x5e6f4a, "◀", 34);
    press(RIGHT, 0x5e6f4a, "▶", 34);
    label(W / 2, 312, p.name, 29, { color: locked ? "#d0d0d0" : "#ffe066", strokeThickness: 6 });
    label(W / 2, 356, `Best at ${p.best}.\nWeak at ${p.weak}.`, 18, { strokeThickness: 4 });
    if (locked) label(W / 2, PICK.y + PICK.h / 2, `CATCH ${p.pilots - caught} MORE PILOTS`, 24, { color: "#8fe3ff", strokeThickness: 5 });
    else if (store.get("plane") === p.key) label(W / 2, PICK.y + PICK.h / 2, "✓ YOU FLY THIS ONE", 24, { color: "#7CFC9A", strokeThickness: 5 });
    else press(PICK, 0x2a9d3a, "FLY THIS ONE", 26);

    // the upgrades
    upgradesOf(p).forEach((u, i) => {
      const y = ROW.y + i * ROW.h;
      const costs = costsOf(p, u.key);
      const at = level(p, u);
      const cost = costs[at];
      const special = i === 0;
      const g = add(this.add.graphics());
      g.fillStyle(special ? 0x5a3f96 : 0x000000, special ? 0.75 : 0.45).fillRoundedRect(14, y, W - 28, ROW.h - 8, 12);
      label(28, y + 18, u.name, 21, { originX: 0, color: "#ffe066", strokeThickness: 4 });
      label(28, y + 44, special ? u.about[Math.min(at, u.about.length - 1)] : u.about, 17, { originX: 0, strokeThickness: 3 });
      costs.forEach((_, n) => {
        g.fillStyle(THEME.outline).fillRoundedRect(262 + n * 24, y + 12, 21, 16, 4);
        g.fillStyle(n < at ? 0x7cfc9a : 0x4d5c48).fillRoundedRect(264 + n * 24, y + 14, 17, 12, 3);
      });
      if (cost === undefined) label(W - 83, y + 31, "MAX", 26, { color: "#7CFC9A", strokeThickness: 5 });
      else if (locked) label(W - 83, y + 31, "🔒", 24);
      else {
        press(price(i), cost <= coins ? 0x2a9d3a : 0x5a5f58, String(cost), 24);
        add(this.add.image(W - 118, y + 31, "coin").setScale(0.62));
      }
    });
  }
}
