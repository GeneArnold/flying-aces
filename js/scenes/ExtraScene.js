// What happens when the last medal is won. Nothing anywhere tells players this is coming.
import * as audio from "../audio.js";
import * as store from "../storage.js";
import { facePic } from "../faces.js";
import { listenForGestures } from "../gestures.js";
import { EXTRA, startExtra } from "../rules.js";
import { H, W, arcade, button, inside, setupCamera, sign, text } from "../ui.js";

const GO = { x: W / 2 - 150, y: 720, w: 300, h: 88 };

export class ExtraScene extends Phaser.Scene {
  constructor() {
    super("Extra");
  }

  // run: the run that won the last medal; it carries on from here
  create(run = {}) {
    setupCamera(this);
    this.ready = false;
    this.cameras.main.setBackgroundColor("#000000");
    const sea = this.add.tileSprite(W / 2, H / 2, W, H, "sea-ember").setTileScale(0.5).setAlpha(0);
    this.sea = sea;
    const key = store.get("plane");
    const plane = this.add.image(W / 2, H - 190, key).setScale(0.5).setAlpha(0);
    const glow = this.add.rectangle(0, 0, W, H, 0xff2020, 0).setOrigin(0).setDepth(20);
    const at = (seconds, what) => this.time.delayedCall(seconds * 1000, what);
    const flash = (k) => this.tweens.add({ targets: glow, fillAlpha: { from: k, to: 0 }, duration: 500 });

    // dun… dun… DUN
    at(1, () => { audio.dun(0); flash(0.25); });
    at(2, () => { audio.dun(1); flash(0.4); });
    at(3.1, () => {
      audio.dun(2);
      flash(0.8);
      this.cameras.main.shake(900, 0.02);
      this.tweens.add({ targets: [sea, plane], alpha: 1, duration: 900 });
    });
    // something very big goes by overhead
    at(4.3, () => {
      audio.play("siren");
      const shade = this.add.image(W / 2, -330, "mother-sh").setScale(1.15).setRotation(Math.PI).setAlpha(0.6).setDepth(5);
      this.tweens.add({ targets: shade, y: H + 330, duration: 3300, ease: "Sine.easeInOut" });
      this.tweens.add({ targets: plane, x: W / 2 + 7, duration: 60, yoyo: true, repeat: 26 }); // it shivers
      this.cameras.main.shake(3000, 0.005);
    });
    ["WHO", "MADE", "MY BOY", "CRY?"].forEach((word, i) => at(7.8 + i * 0.6, () => {
      audio.play("bang");
      const t = arcade(this, W / 2, 190 + i * 84, word, i === 3 ? 72 : 46, { color: i === 3 ? "#ff4d4d" : "#ffffff", strokeThickness: 12 }).setDepth(10).setScale(2.2);
      this.words = [...(i ? this.words : []), t];
      this.tweens.add({ targets: t, scale: 1, duration: 160, ease: "Quad.easeIn", onComplete: () => this.cameras.main.shake(140, 0.01) });
    }));
    // the mission that was never on the map
    at(11.2, () => {
      this.words.forEach((t) => t.destroy());
      store.set("extra", true);
      audio.dun(2);
      flash(0.6);
      const panel = this.add.container(0, -H);
      panel.add(sign(this, W / 2, 380, 490, 250));
      panel.add(text(this, W / 2, 300, "ONE LAST MISSION", 28, { color: "#ff9e9e" }));
      panel.add(arcade(this, W / 2, 372, EXTRA.name, 36, { color: "#ffe066", fit: 440 }));
      panel.add(text(this, W / 2, 440, EXTRA.note, 21, { strokeThickness: 5 }));
      panel.add(this.add.image(W / 2, 600, facePic(this, "mother", "x")).setScale(0.95));
      this.tweens.add({ targets: panel, y: 0, duration: 420, ease: "Bounce.easeOut", onComplete: () => this.cameras.main.shake(300, 0.015) });
    });
    at(12.2, () => {
      const go = button(this, GO, 0xe63946, "BRING IT ON!", 36);
      this.tweens.add({ targets: go.label, scale: 1.08, duration: 400, yoyo: true, repeat: -1 });
      audio.play("fanfare");
      this.ready = true;
    });
    listenForGestures(this, { lockMs: 600, onTap: (x, y) => this.ready && inside(x, y, GO) && this.go(run) });
  }

  // A fresh plane for it, but the run's score, coins and guns come along.
  go(run) {
    audio.play("engine");
    const fresh = startExtra();
    this.scene.start("Day", { ...run, ...fresh, guns: Math.max(run.guns ?? 0, fresh.guns), hp: undefined, health: 1 });
  }

  update(_, ms) {
    this.sea.tilePositionY -= ms * 0.12;
  }
}
