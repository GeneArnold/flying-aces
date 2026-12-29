// The mission map: every mission you've reached can be flown again, as often as you like, for more coins
// and pilots. Tap one to go to its card. BACK goes to the title.
import * as audio from "../audio.js";
import * as store from "../storage.js";
import { facePic, medalPic } from "../faces.js";
import { listenForGestures } from "../gestures.js";
import { COURSES, MISSIONS, REGIONS, REGION_SIZE, EXTRA, startAt, startExtra } from "../rules.js";
import { arcade, H, THEME, W, backdrop, button, enemyPic, floatText, inside, setupCamera, sign, text } from "../ui.js";

const BACK = { x: W / 2 - 80, y: H - 62, w: 160, h: 50 };
const EXTRA_BACK = { x: 18, y: H - 62, w: 116, h: 50 }; // BACK moves over once there is one more mission
const MORE = { x: 146, y: H - 62, w: W - 164, h: 50 };
const TOP = 146; // where the first region starts
const ROW = 124;
const cell = (i) => ({ x: 18 + (i % REGION_SIZE) * 128, y: TOP + 26 + Math.floor(i / REGION_SIZE) * ROW, w: 120, h: 86 });

export class MissionsScene extends Phaser.Scene {
  constructor() {
    super("Missions");
  }

  create() {
    setupCamera(this);
    backdrop(this);
    this.add.rectangle(0, 0, W, H, 0x000000, 0.4).setOrigin(0);
    sign(this, W / 2, 46, 330, 72);
    arcade(this, W / 2, 48, "MISSIONS", 32, { color: "#ffe066" });
    text(this, W / 2, 104, "Fly any of them again for more coins and pilots.", 20, { strokeThickness: 4 });
    text(this, W / 2, 130, "★ = your plane is the right one. Win it for a medal!", 16, { color: "#7CFC9A", strokeThickness: 4 });

    // won in the right plane
    this.medals = store.get("medals");
    this.add.image(W - 62, 28, medalPic(this, "king", MISSIONS.length - 1)).setScale(0.26);
    arcade(this, W - 62, 66, `${this.medals.length}/${MISSIONS.length}`, 13, { color: "#ffe066", strokeThickness: 4 });

    this.furthest = store.furthest();
    REGIONS.forEach((name, r) => text(this, 20, TOP + 12 + r * ROW, name, 18, { originX: 0, color: "#fff3c4", strokeThickness: 4 }));
    MISSIONS.forEach((m, i) => this.drawCell(m, i));
    const extra = store.get("extra");
    const back = extra ? EXTRA_BACK : BACK;
    button(this, back, 0x7d5a3c, "BACK", 26);
    if (extra) {
      button(this, MORE, 0xb3245c, "", 20);
      this.add.image(MORE.x + 34, MORE.y + 21, facePic(this, "mother", "x")).setScale(0.22);
      arcade(this, MORE.x + MORE.w / 2 + 22, MORE.y + 27, EXTRA.name, 20, { color: "#ffe066", strokeThickness: 5 });
      if (store.get("winners").length) this.add.image(MORE.x + MORE.w - 24, MORE.y + 24, "crown").setScale(0.45);
    }

    listenForGestures(this, {
      lockMs: 500,
      onTap: (x, y) => {
        if (inside(x, y, back)) return this.scene.start("Title");
        if (extra && inside(x, y, MORE)) return this.scene.start("Day", startExtra());
        const i = MISSIONS.findIndex((_, n) => inside(x, y, cell(n)));
        if (i >= 0) this.pick(i);
      },
    });
  }

  drawCell(m, i) {
    const r = cell(i);
    const course = COURSES[m.course];
    const open = i < this.furthest;
    const next = i === this.furthest - 1; // the furthest one reached
    const g = this.add.graphics();
    g.fillStyle(next ? 0xffe066 : THEME.outline).fillRoundedRect(r.x - 3, r.y - 3, r.w + 6, r.h + 6, 14);
    g.fillStyle(open ? (next ? 0x2a9d3a : 0x2a6f9d) : 0x3a4048).fillRoundedRect(r.x, r.y, r.w, r.h, 11);
    arcade(this, r.x + 34, r.y + 36, String(i + 1), 24, { color: open ? "#ffffff" : "#8b929a", strokeThickness: 6 });
    if (!open) {
      text(this, r.x + 86, r.y + 34, "🔒", 24);
    } else {
      // once it's won, the face you took hangs there instead
      if (this.medals.includes(i)) this.add.image(r.x + 90, r.y + 32, medalPic(this, m.boss, i)).setScale(0.32);
      else enemyPic(this, r.x + 86, r.y + 35, course.pic, 54, 44);
      if (!this.medals.includes(i) && course.plane === store.get("plane")) text(this, r.x + r.w - 12, r.y + 12, "★", 22, { color: "#7CFC9A", strokeThickness: 5 });
    }
    text(this, r.x + r.w / 2, r.y + 71, course.name, 14, { color: open ? "#ffffff" : "#8b929a", strokeThickness: 3 });
  }

  pick(i) {
    if (i < this.furthest) {
      audio.unlock();
      audio.play("pop");
      this.scene.start("Day", startAt(i));
      return;
    }
    audio.play("nope");
    const r = cell(i);
    floatText(this, Math.min(W - 130, Math.max(130, r.x + r.w / 2)), r.y + 20, `WIN MISSION ${i} FIRST`, "#ff9e9e", 22);
  }
}
