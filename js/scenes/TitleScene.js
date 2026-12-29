// Fun Shed kit v1.5
// The title: the plane and its wingmen over the sea. Tap PLAY (or swipe up) to fly the furthest
// mission you've reached, MISSIONS to pick another one, HANGAR
// to spend coins and look over the planes, and HIGH SCORES (or swipe down) for the boards. Only the buttons start things, so a stray tap does nothing.
// Tap your initials to change them, or SOUND to mute.
// At the bottom: the version, and an update button when a newer release is out (js/update.js).
import * as audio from "../audio.js";
import * as store from "../storage.js";
import { install, installHint, onHintChange } from "../install.js";
import { listenForGestures } from "../gestures.js";
import { MISSIONS, startAt, startExtra } from "../rules.js";
import { checkForUpdate, update, versionLabel } from "../update.js";
import { canBuy } from "./HangarScene.js";
import { CONFIG } from "../config.js";
import { arcade, W, backdrop, button, inside, setupCamera, text, sign } from "../ui.js";

const PLAY = { x: W / 2 - 150, y: 410, w: 300, h: 90 };
const HANGAR = { x: W / 2 - 170, y: 524, w: 164, h: 56 };
const SCORES = { x: W / 2 + 6, y: 524, w: 164, h: 56 };
const MAP = { x: W / 2 - 170, y: 600, w: 340, h: 50 }; // pick any mission reached
const INSTALL = { x: 40, y: 906, w: W - 80, h: 34 }; // the install hint, or the update button
const TIP = { x: W / 2 - 110, y: 872, w: 220, h: 32 }; // the tip jar, hidden until it has an address
const VERSION_AREA = { x: 60, y: 940, w: W - 120, h: 20 };
// ?mission=3 starts on mission 3, for trying out the later ones.
const ASKED = parseInt(new URLSearchParams(location.search).get("mission"), 10);

// letters that go from yellow to red, top to bottom
const sunset = (t) => {
  const g = t.context.createLinearGradient(0, 0, 0, t.height);
  [[0.15, "#fff6b0"], [0.45, "#ffd23f"], [0.5, "#ff9a2e"], [0.9, "#e63946"]].forEach(([at, c]) => g.addColorStop(at, c));
  return t.setFill(g);
};

export class TitleScene extends Phaser.Scene {
  constructor() {
    super("Title");
  }

  create() {
    setupCamera(this);
    backdrop(this);

    sign(this, W / 2, 216, 470, 190);
    sunset(arcade(this, W / 2, 178, "FLYING", 58, { strokeThickness: 13 }));
    sunset(arcade(this, W / 2, 254, "ACES", 74, { strokeThickness: 14 }));
    text(this, W / 2, 340, "The Sourpuss Squadron is back.", 24, { strokeThickness: 6 });

    // The plane and its wingmen, bobbing along over the sea.
    for (const [key, x, y, scale] of [["wingman", W / 2 - 130, 838, 0.8], ["wingman", W / 2 + 130, 838, 0.8], [store.get("plane"), W / 2, 776, 1.05]]) {
      const shade = this.add.image(x + 50, y + 70, key + "-sh").setScale(scale * 0.8).setAlpha(0.28);
      const pic = this.add.image(x, y, key).setScale(scale);
      this.tweens.add({ targets: [pic, shade], y: "-=14", duration: 1300 + x, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    }

    // Who is playing (tap to change initials), and sound on or off (tap to change).
    const badge = this.add.graphics();
    badge.fillStyle(0x000000, 0.3).fillRoundedRect(W - 128, 18, 110, 62, 14);
    text(this, W - 73, 46, store.get("player").initials, 34, { color: "#ffe066" });
    if (store.get("winners").includes(store.get("player").initials)) this.add.image(W - 128, 24, "crown").setScale(0.5).setAngle(-18);
    text(this, W - 73, 96, "CHANGE", 13, { color: "#ffffff", strokeThickness: 3 });
    this.meArea = { x: W - 140, y: 0, w: 140, h: 120 };
    this.soundText = text(this, 22, 40, "", 18, { originX: 0, color: "#ffffff" });
    this.soundArea = { x: 0, y: 0, w: 150, h: 90 };
    this.showSound();

    const best = store.topScore();
    const challenge = store.get("challenge");
    if (challenge) {
      const banner = text(this, W / 2, 380, `${challenge.initials} DARES YOU: BEAT ${challenge.score.toLocaleString()}!`, 24, { color: "#7CFC9A" });
      this.tweens.add({ targets: banner, scale: 1.06, duration: 400, yoyo: true, repeat: -1 });
    } else if (best) {
      text(this, W / 2, 380, `YOUR BEST  ${best.toLocaleString()}`, 20, { color: "#ffffff", strokeThickness: 4 });
    }

    const go = button(this, PLAY, 0x2a9d3a, "▶ PLAY", 46);
    this.tweens.add({ targets: go.label, scale: 1.1, duration: 600, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    button(this, SCORES, 0x2a6f9d, "HIGH SCORES", 20);
    button(this, HANGAR, 0xe07a1f, "HANGAR", 24);
    if (canBuy()) { // something in there is affordable
      this.add.circle(HANGAR.x + HANGAR.w - 4, HANGAR.y + 2, 15, 0xe63946).setStrokeStyle(3, 0xffffff);
      text(this, HANGAR.x + HANGAR.w - 4, HANGAR.y + 2, "!", 22, { strokeThickness: 0 });
    }
    button(this, MAP, 0x7d5a3c, `MISSIONS · ${store.furthest()} OF ${MISSIONS.length} OPEN`, 22);
    this.installBox = this.add.graphics();
    this.installText = text(this, W / 2, INSTALL.y + INSTALL.h / 2, "", 17, { color: "#ffffff", strokeThickness: 3 });
    this.versionText = text(this, W / 2, 951, versionLabel(), 12, { color: "#ffffff", strokeThickness: 2 });
    if (CONFIG.tipUrl) text(this, W / 2, TIP.y + TIP.h / 2, "☕ Buy Gene a coffee", 14, { color: "#ffffff", strokeThickness: 3 });
    this.showInstall();
    onHintChange(() => this.scene.isActive() && this.showInstall());
    this.lookForUpdate(false);
    // Coming back to the game from another app checks again: a phone often keeps the game open for days.
    const back = () => !document.hidden && this.lookForUpdate(false);
    document.addEventListener("visibilitychange", back);
    this.events.once("shutdown", () => document.removeEventListener("visibilitychange", back));

    listenForGestures(this, {
      lockMs: 800, // a tap left over from the last screen can't press anything here
      onSwipe: (dir) => {
        if (dir === "up") this.play();
        else if (dir === "down") this.scene.start("Board");
      },
      onTap: (x, y) => {
        if (inside(x, y, this.meArea)) this.scene.start("Name");
        else if (this.hint?.update && inside(x, y, INSTALL)) this.runUpdate();
        else if (this.hint?.tap && inside(x, y, INSTALL)) install();
        else if (this.hint?.link && inside(x, y, INSTALL)) window.open(this.hint.link, "_blank");
        else if (CONFIG.tipUrl && inside(x, y, TIP)) window.open(CONFIG.tipUrl, "_blank", "noopener");
        else if (inside(x, y, VERSION_AREA)) this.lookForUpdate(true);
        else if (inside(x, y, this.soundArea)) this.toggleSound();
        else if (inside(x, y, PLAY)) this.play();
        else if (inside(x, y, MAP)) this.scene.start("Missions");
        else if (inside(x, y, HANGAR)) this.scene.start("Hangar");
        else if (inside(x, y, SCORES)) this.scene.start("Board");
      },
    });
  }

  play() {
    audio.unlock();
    audio.play("engine");
    if (!ASKED && store.allMedals()) {
      if (!store.get("extra")) return this.scene.start("Extra"); // the app was closed before it opened
      if (!store.get("winners").length) return this.scene.start("Day", startExtra());
    }
    this.scene.start("Day", startAt(Phaser.Math.Clamp(ASKED || store.furthest(), 1, MISSIONS.length) - 1));
  }

  // Asks the site whether a newer release is out. `asked` is a tap on the version, which gets an answer.
  async lookForUpdate(asked) {
    if (asked) this.versionText.setText("checking for an update…");
    const newer = await checkForUpdate();
    if (!this.scene.isActive()) return;
    this.updateReady = newer === true;
    this.showInstall();
    if (!asked) return;
    const answer = newer === null ? "couldn't check (no signal?)" : newer ? "an update is ready" : "you have the latest version ✓";
    this.versionText.setText(answer);
    this.time.delayedCall(2500, () => this.versionText.setText(versionLabel()));
  }

  runUpdate() {
    this.installText.setText("⏳ UPDATING…");
    this.hint = null;
    update();
  }

  // "Install me", while the game is playing in a browser tab on a phone (js/install.js), or the
  // update button when a newer release is out.
  showInstall() {
    this.hint = this.updateReady ? { words: "⬆ NEW VERSION! TAP TO UPDATE", tap: true, update: true } : installHint();
    this.installBox.clear();
    this.installText.setText(this.hint?.words ?? "");
    if (!this.hint || this.hint.link) return; // the install link is plain small words, no box
    this.installBox.fillStyle(this.hint.update ? 0xe07a1f : this.hint.tap ? 0x2a9d8f : 0x000000, this.hint.tap ? 1 : 0.3);
    this.installBox.fillRoundedRect(INSTALL.x, INSTALL.y, INSTALL.w, INSTALL.h, 17);
  }

  toggleSound() {
    const on = !store.get("sound");
    store.set("sound", on);
    audio.setEnabled(on);
    this.showSound();
    audio.play("pop");
  }

  showSound() {
    this.soundText.setText(store.get("sound") ? "SOUND ON" : "SOUND OFF");
  }
}
