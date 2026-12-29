// Fun Shed kit v1.5
// The card before each mission (the kit's day card): where you're flying, what kind of mission it is, and
// the plane to take, like picking the right car for the course. TAKE OFF starts it. It waits for you,
// because there's a choice to make: HANGAR spends coins first, and MISSIONS ends the run (its score is saved)
// and picks another mission. The very first time it shows how to play instead of the planes.
import * as audio from "../audio.js";
import * as store from "../storage.js";
import { FACE_MIDDLE, facePic, medalPic } from "../faces.js";
import { listenForGestures } from "../gestures.js";
import { BOSSES, COURSES, MISSIONS, REGIONS, REGION_SIZE, missionOf, planeFor } from "../rules.js";
import { arcade, H, W, backdrop, button, enemyPic, inside, setupCamera, sign, text } from "../ui.js";

const LEFT = { x: 24, y: 560, w: 76, h: 120 };
const RIGHT = { x: W - 100, y: 560, w: 76, h: 120 };
const GO = { x: W / 2 - 126, y: 846, w: 252, h: 84 };
const HANGAR = { x: 16, y: 860, w: 114, h: 58 };
const MAP = { x: W - 130, y: 860, w: 114, h: 58 };

export class DayScene extends Phaser.Scene {
  constructor() {
    super("Day");
  }

  // run: { mission (from 0), score, … }, handed on to PlayScene
  create(run) {
    setupCamera(this);
    this.run = run;
    const m = missionOf(run);
    this.course = COURSES[m.course];
    const caught = store.get("totals").pilots;
    this.planes = store.planes().filter((p) => p.pilots <= caught);
    this.caught = caught;
    this.looking = Math.max(0, this.planes.findIndex((p) => p.key === store.get("plane")));
    backdrop(this);
    this.add.rectangle(0, 0, W, H, 0x000000, 0.4).setOrigin(0);

    sign(this, W / 2, 118, 470, 190);
    text(this, W / 2, 60, run.extra ? "THE LAST MISSION" : `${REGIONS[Math.floor(run.mission / REGION_SIZE) % REGIONS.length]} · MISSION ${run.mission + 1}`, 24, { color: "#fff3c4" });
    arcade(this, W / 2, 118, m.name, 32, { color: "#ffe066", strokeThickness: 8, fit: 420 });
    text(this, W / 2, 172, m.note, 21, { strokeThickness: 5 });

    // the kind of mission, and who's waiting at the end
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.45).fillRoundedRect(24, 232, W - 48, 96, 16).fillRoundedRect(24, 340, W - 48, 96, 16);
    enemyPic(this, 86, 280, this.course.pic, 86, 66);
    text(this, 148, 260, this.course.name, 30, { originX: 0, color: "#8fe3ff", strokeThickness: 5 });
    text(this, 148, 299, this.course.about, 20, { originX: 0, strokeThickness: 4 });
    const b = BOSSES[m.boss];
    // the boss, in the face it wears on this mission
    const face = run.extra ? "x" : run.mission % MISSIONS.length;
    const boss = enemyPic(this, 86, 388, m.boss + "-bare", 104, 88);
    this.add.image(86 + b.face[0] * boss.scale * 2, 388 + b.face[1] * boss.scale * 2, facePic(this, m.boss, face)).setOrigin(0.5, FACE_MIDDLE).setScale((b.face[2] / 120) * boss.scale);
    if (!run.extra && store.get("medals").includes(run.mission % MISSIONS.length)) this.add.image(W - 62, 388, medalPic(this, m.boss, face)).setScale(0.38);
    text(this, 148, 370, "THE BOSS", 18, { originX: 0, strokeThickness: 4 });
    text(this, 148, 402, b.name, 27, { originX: 0, color: "#ff9e9e", strokeThickness: 5 });

    this.content = this.add.container(0, 0);
    this.howTo = this.planes.length === 1 && run.mission === 0 && store.reached() < 2;
    if (this.howTo) {
      const rows = [["hero", 0.55, "Drag anywhere to fly.\nYou fire by yourself."], ["bomb", 0.65, "LOOP dodges everything.\nBOMB clears the sky."], ["red", 0.75, "Get a whole red squadron\nand it drops a prize."], ["chute", 0.7, "Coins buy upgrades.\nPilots unlock planes."]];
      rows.forEach(([key, scale, words], i) => {
        const y = 490 + i * 88;
        this.add.image(92, y, key).setScale(scale).setRotation(key === "red" ? Math.PI : 0);
        text(this, 150, y, words, 23, { originX: 0, strokeThickness: 5 }).setAlign("left");
      });
    } else this.draw();

    const go = button(this, GO, 0x2a9d3a, "TAKE OFF!", 38);
    if (!this.howTo) {
      button(this, HANGAR, 0xe07a1f, "HANGAR", 21);
      button(this, MAP, 0x7d5a3c, "MISSIONS", 18);
    }
    this.tweens.add({ targets: go.label, scale: 1.08, duration: 500, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });

    this.started = false;
    listenForGestures(this, {
      lockMs: 600,
      onTap: (x, y) => {
        if (inside(x, y, GO)) this.start();
        else if (!this.howTo && inside(x, y, HANGAR)) this.hangar();
        else if (!this.howTo && inside(x, y, MAP)) this.leave("Missions");
        else if (inside(x, y, LEFT)) this.look(-1);
        else if (inside(x, y, RIGHT)) this.look(1);
      },
      onSwipe: (dir) => {
        if (dir === "up") this.start();
        else if (dir === "left") this.look(1);
        else if (dir === "right") this.look(-1);
      },
    });
  }

  // The run waits while you spend its coins.
  hangar() {
    store.set("plane", this.planes[this.looking].key);
    this.scene.start("Hangar", { run: this.run });
  }

  // Ends the run between missions: it still goes on the board.
  leave(to) {
    if (this.run.score) store.recordRun(this.run.score, this.run.mission);
    this.scene.start(to);
  }

  back() {
    this.leave("Title");
  }

  look(by) {
    if (this.howTo || this.planes.length < 2) return;
    this.looking = (this.looking + by + this.planes.length) % this.planes.length;
    audio.play("tick");
    this.draw();
  }

  draw() {
    this.content.removeAll(true);
    const add = (thing) => (this.content.add(thing), thing);
    const label = (...args) => add(text(this, ...args));
    const p = this.planes[this.looking];
    const best = planeFor(this.course.plane);
    label(W / 2, 474, "PICK YOUR PLANE", 22, { color: "#fff3c4", strokeThickness: 5 });
    if (this.planes.length > 1) {
      for (const [r, words] of [[LEFT, "◀"], [RIGHT, "▶"]]) {
        const b = button(this, r, 0x5e6f4a, words, 32);
        add(b.g);
        add(b.label);
      }
    }
    add(this.add.image(W / 2, 572, p.key).setScale(1));
    label(W / 2, 672, p.name, 29, { color: "#ffe066", strokeThickness: 6 });
    label(W / 2, 708, `Best at ${p.best}. Weak at ${p.weak}.`, 18, { strokeThickness: 4 });
    if (!this.course.plane) {
      label(W / 2, 756, "TAKE YOUR FAVORITE", 25, { color: "#7CFC9A", strokeThickness: 6 });
      label(W / 2, 794, "And bring bombs.", 20, { strokeThickness: 4 });
      return;
    }
    const right = p === best;
    let words = `★ BEST FOR THIS: ${best.name}`;
    if (right) words = "★ RIGHT PLANE FOR THE JOB!";
    label(W / 2, 756, words, 25, { color: right ? "#7CFC9A" : "#ffd28a", strokeThickness: 6 });
    const medal = store.get("medals").includes(this.run.mission % MISSIONS.length) ? "" : " AND A MEDAL";
    const more = best.pilots - this.caught;
    label(W / 2, 794, more > 0 ? `(catch ${more} more pilots to unlock it)` : right ? `+50% COINS${medal}` : `It earns +50% coins${medal.toLowerCase()} here`, 20, { strokeThickness: 4 });
  }

  start() {
    if (this.started) return;
    this.started = true;
    if (!this.howTo) store.set("plane", this.planes[this.looking].key);
    audio.play("engine");
    this.scene.start("Play", this.run);
  }
}
