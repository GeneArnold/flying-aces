// The flying: drag anywhere to move, the guns fire by themselves, LOOP dodges anything, BOMB clears the
// screen. A mission is a list of waves (js/rules.js), then a boss. Ships and islands scroll by below.
import * as audio from "../audio.js";
import * as store from "../storage.js";
import { BOMB_DODGE, BOSSES, COURSES, CREW, DROPS, ENEMIES, POINTS, REGION_SIZE, RIGHT_PLANE_BONUS, bossToughness, enemyHealth, flier, keepGuns, MISSIONS, missionOf, planeFor, toughness } from "../rules.js";
import { FACE_MIDDLE, dropFaces, facePic, medalPic } from "../faces.js";
import { arcade, H, W, fingerAt, floatText, inside, setupCamera, text } from "../ui.js";

const SCROLL = 62; // how fast the sea goes by
const LOOP = { x: 58, y: H - 66, r: 46 };
const BOMB = { x: W - 58, y: H - 66, r: 46 };
const PAUSE = { x: W - 70, y: 0, w: 70, h: 70 };
const MUTE = { x: W - 70, y: 70, w: 70, h: 62 }; // quick mute, without stopping the game
const TOP = 170; // how far up and down the plane may go
const BOTTOM = H - 150;
const WINGS = [-62, 62, -104, 104]; // the second pair is the Dandelion's special
const DOWN = Math.PI; // everything is drawn nose up
const pick = (list) => Phaser.Utils.Array.GetRandom(list);
const between = Phaser.Math.FloatBetween;

export class PlayScene extends Phaser.Scene {
  constructor() {
    super("Play");
  }

  // run: { mission (from 0), score, coins, pilots, bosses, guns, wings, bombs, drops, and hp, or health
  // (0 to 1) when it comes from another mission, where it may have been another plane }
  create(run) {
    setupCamera(this);
    this.time.paused = false; // Phaser keeps these through a restart
    this.tweens.resumeAll();
    this.input.addPointer(2); // one thumb flies, the other presses LOOP or BOMB
    const model = planeFor(store.get("plane"));
    this.fly = flier(model, store.levelsOf(model));
    this.run = { mission: 0, score: 0, coins: 0, pilots: 0, bosses: 0, guns: 0, wings: [], bombs: this.fly.bombs, drops: 0, ...run };
    const r = this.run;
    r.hp ??= Phaser.Math.Clamp(Math.round((r.health ?? 1) * this.fly.hp), 1, this.fly.hp);
    r.bombs = Phaser.Math.Clamp(r.bombs, this.fly.bombs, this.fly.maxBombs);
    // room for two wingmen, or four; a squadron leader starts with them
    r.wings = WINGS.slice(0, this.fly.leader > 1 ? 4 : 2).map((_, i) => !!r.wings[i] || this.fly.leader > 0);
    this.coinsBefore = r.coins;
    this.mission = missionOf(this.run);
    this.faceOf = this.run.extra ? "x" : this.run.mission % MISSIONS.length; // each mission's boss has its own face
    dropFaces(this, this.faceOf);
    this.course = COURSES[this.mission.course];
    this.tough = toughness(this.run.mission);
    this.thick = enemyHealth(this.run.mission);
    store.reach(this.run.mission + 1);
    this.phase = "fly"; // fly | won | down
    this.clock = 0;
    this.waveIn = 1.6;
    this.nextWave = 0;
    this.squads = 0;
    this.safe = 1.5;
    this.fireIn = 0;
    this.loopLeft = 0;
    this.loopWait = 0;
    this.beatIn = 0;
    this.step = 0;
    this.islandIn = 1;
    this.bank = 0;
    this.bombing = false;
    this.leaving = false;
    this.finger = null;
    this.bubbleIn = 0; // the Bathtub's shield is up when this reaches 0
    this.quillIn = 1;
    this.wingsIn = 0;
    this.bolts = 0; // lightning still to strike
    this.boltIn = 0;
    this.sliced = new Set(); // what this LOOP has already cut
    this.boss = null;
    this.enemies = [];
    this.scenery = []; // islands, wrecks and clouds: they only scroll
    this.live = { shot: [], orb: [], coin: [], chute: [], drop: [] };
    this.spare = { shot: [], orb: [] }; // used pictures, kept to use again

    this.sea = this.add.tileSprite(W / 2, H / 2, W, H, "sea-" + this.mission.sea).setTileScale(0.5);
    const emitter = (key, depth, opts) => this.add.particles(0, 0, key, { emitting: false, ...opts }).setDepth(depth);
    this.wake = emitter("puff", 1, { lifespan: 900, scale: { start: 0.15, end: 0.6 }, alpha: { start: 0.35, end: 0 }, speedY: { min: 20, max: 50 }, speedX: { min: -14, max: 14 } });
    this.smoke = emitter("puff", 21, { lifespan: { min: 500, max: 1000 }, scale: { start: 0.35, end: 1.1 }, alpha: { start: 0.65, end: 0 }, tint: [0x333333, 0x555555, 0x222222], speed: { min: 10, max: 70 } });
    this.fire = emitter("puff", 22, { lifespan: { min: 180, max: 460 }, scale: { start: 0.8, end: 0.1 }, tint: [0xfff1a8, 0xffb02e, 0xff6a1f], speed: { min: 20, max: 170 }, blendMode: "ADD" });
    this.sparks = emitter("bit", 23, { lifespan: { min: 150, max: 420 }, scale: { start: 0.6, end: 0 }, tint: [0xffffff, 0xffe066, 0xff9a3c], speed: { min: 90, max: 330 } });
    if (this.mission.rain) {
      this.add.particles(0, 0, "bit", { x: { min: 0, max: W + 120 }, y: -20, lifespan: 1000, speedY: 1150, speedX: -120, scaleX: 0.1, scaleY: 1.5, alpha: 0.35, frequency: 14 }).setDepth(30);
    }
    if (this.mission.snow) {
      this.add.particles(0, 0, "bit", { x: { min: -60, max: W + 60 }, y: -20, lifespan: 5000, speedY: { min: 190, max: 320 }, speedX: { min: -40, max: 40 }, scale: { min: 0.2, max: 0.6 }, alpha: 0.75, frequency: 45 }).setDepth(30);
    }
    this.dark = this.add.rectangle(0, 0, W, H, 0x050a1c, this.mission.sea === "night" ? 0.28 : 0).setOrigin(0).setDepth(24);
    this.flash = this.add.rectangle(0, 0, W, H, 0xffffff, 0).setOrigin(0).setDepth(40);

    this.plane = this.add.image(W / 2, H + 60, model.key).setScale(0.5).setDepth(12);
    this.planeShadow = this.shadow(model.key);
    this.wingmen = WINGS.slice(0, this.run.wings.length).map((dx) => {
      const pic = this.add.image(W / 2 + dx, H + 90, "wingman").setScale(0.5).setDepth(11);
      return { dx, pic, shade: this.shadow("wingman") };
    });
    this.bubble = this.add.image(-200, -200, "bubble").setScale(0.5).setDepth(13).setVisible(false);
    this.zap = this.add.graphics().setDepth(26);
    this.at = { x: W / 2, y: H - 230 }; // where the plane is heading; it flies in from below

    this.drawScreen();
    this.say(this.mission.name, "GET READY!", 1.6);

    this.input.on("pointerdown", (p) => this.press(p));
    this.input.on("pointermove", (p) => this.drag(p));
    for (const e of ["pointerup", "pointerupoutside"]) {
      this.input.on(e, (p) => {
        audio.unlock();
        if (this.finger?.id === p.id) this.finger = null;
      });
    }
    this.keys = this.input.keyboard?.createCursorKeys();
    this.input.keyboard?.on("keydown-SPACE", () => this.loop());
    this.input.keyboard?.on("keydown-B", () => this.bomb());
    this.input.keyboard?.on("keydown-M", () => this.mute());
    this.muteText = text(this, MUTE.x + 38, MUTE.y + 26, "", 26, { strokeThickness: 0 }).setDepth(50);
    this.showMute();
    this.events.on("resume", this.showMute, this); // the pause screen has the same switch
    this.events.once("shutdown", () => this.events.off("resume", this.showMute, this));
    const hidden = () => document.hidden && this.pause();
    document.addEventListener("visibilitychange", hidden);
    this.events.once("shutdown", () => document.removeEventListener("visibilitychange", hidden));
  }

  shadow(key) {
    return this.add.image(-200, -200, key + "-sh").setScale(0.4).setAlpha(0.28).setDepth(4);
  }

  // ---- the numbers and buttons ----

  drawScreen() {
    const g = this.add.graphics().setDepth(50);
    g.fillStyle(0x14202b).fillRoundedRect(10, 14, 172, 36, 9);
    g.fillStyle(0x4d5c48).fillRoundedRect(13, 17, 166, 30, 7);
    text(this, 30, 32, "✚", 20, { color: "#ffe066", strokeThickness: 3 }).setDepth(51);
    this.health = this.add.graphics().setDepth(51);
    // the best score to beat, and yours, like on the old machines
    this.best = store.topScore();
    this.bestText = arcade(this, W / 2 + 6, 15, "", 10, { color: "#ff7a6b", strokeThickness: 3 }).setDepth(51);
    this.scoreText = arcade(this, W / 2 + 6, 38, "0", 19, { strokeThickness: 5 }).setDepth(51);
    this.add.image(W - 158, 32, "coin").setScale(0.5).setDepth(51);
    this.coinText = arcade(this, W - 142, 34, "0", 14, { originX: 0, color: "#ffe066" }).setDepth(51);
    g.fillStyle(0x14202b).fillRoundedRect(W - 60, 10, 48, 44, 10);
    g.fillStyle(0x4d5c48).fillRoundedRect(W - 57, 13, 42, 38, 8);
    g.fillStyle(0xffe066).fillRoundedRect(W - 46, 21, 7, 22, 2).fillRoundedRect(W - 33, 21, 7, 22, 2);
    // how close the caught pilots are to patching up the plane
    this.add.image(24, 68, "chute").setScale(0.36).setDepth(51);
    this.crew = this.add.graphics().setDepth(51);
    this.bossBar = this.add.graphics().setDepth(51);
    this.bossName = text(this, W / 2, 72, "", 17, { color: "#ffd0c8" }).setDepth(52);

    this.pads = this.add.graphics().setDepth(50);
    this.loopText = text(this, LOOP.x, LOOP.y, "LOOP", 21).setDepth(51);
    this.add.image(BOMB.x, BOMB.y - 7, "bomb").setScale(0.46).setDepth(51);
    this.bombText = text(this, BOMB.x, BOMB.y + 27, "", 20, { color: "#ffe066" }).setDepth(51);

    this.big = arcade(this, W / 2, 402, "", 34, { originY: 1, color: "#ffe066", strokeThickness: 9, wrap: W - 40 }).setDepth(60);
    this.small = text(this, W / 2, 416, "", 24, { originY: 0, strokeThickness: 6, wrap: W - 50 }).setDepth(60);
    this.shown = "";
  }

  say(big, small = "", seconds = 1.8) {
    this.big.setText(big).setVisible(true).setScale(0.6);
    this.tweens.add({ targets: this.big, scale: 1, duration: 220, ease: "Back.easeOut" });
    this.small.setText(small).setVisible(true);
    this.wordsUntil = this.clock + seconds;
  }

  showNumbers() {
    const r = this.run;
    this.scoreText.setText(r.score.toLocaleString("en-US"));
    this.bestText.setText("HIGH " + Math.max(this.best, r.score).toLocaleString("en-US"));
    this.coinText.setText(String(r.coins));
    this.bombText.setText("×" + r.bombs);
    if (this.shown !== String(r.hp)) {
      this.shown = String(r.hp);
      this.health.clear();
      const barW = 126 / this.fly.hp;
      for (let i = 0; i < this.fly.hp; i++) {
        const colour = i >= r.hp ? 0x26301f : r.hp <= 2 ? 0xff4d4d : i < 2 ? 0xe63946 : i < 4 ? 0xf08c2e : 0xf2d13c;
        this.health.fillStyle(colour).fillRoundedRect(48 + i * barW, 22, barW - 3, 20, 3);
      }
    }
    this.crew.clear().fillStyle(0x14202b).fillRoundedRect(38, 62, 56, 12, 6);
    const caught = (r.pilots % CREW) / CREW;
    if (caught) this.crew.fillStyle(0x7cfc9a).fillRoundedRect(40, 64, 52 * caught, 8, 4);
    // LOOP fills up like a gauge while it recharges
    const full = 1 - this.loopWait / this.fly.loopEvery;
    const g = this.pads.clear();
    for (const [b, on] of [[LOOP, full >= 1], [BOMB, r.bombs > 0]]) {
      g.fillStyle(0x14202b, 0.75).fillCircle(b.x, b.y, b.r);
      g.fillStyle(on ? 0x5d7a3a : 0x3c463a, 0.9).fillCircle(b.x, b.y, b.r - 4);
    }
    if (full < 1) g.lineStyle(6, 0xffe066, 0.9).beginPath().arc(LOOP.x, LOOP.y, LOOP.r - 5, -Math.PI / 2, -Math.PI / 2 + full * Math.PI * 2).strokePath();
    this.loopText.setAlpha(full >= 1 ? 1 : 0.45);
  }

  // ---- the thumbs ----

  press(p) {
    audio.unlock();
    const at = fingerAt(this, p);
    if (inside(at.x, at.y, PAUSE)) return this.pause();
    if (inside(at.x, at.y, MUTE)) return this.mute();
    if (Math.hypot(at.x - LOOP.x, at.y - LOOP.y) < LOOP.r + 8) return this.loop();
    if (Math.hypot(at.x - BOMB.x, at.y - BOMB.y) < BOMB.r + 8) return this.bomb();
    this.finger = { id: p.id, x: at.x, y: at.y }; // the plane doesn't jump to the thumb, it follows its moves
  }

  drag(p) {
    if (this.finger?.id !== p.id) return;
    const { x, y } = fingerAt(this, p);
    this.steer((x - this.finger.x) * this.fly.drag, (y - this.finger.y) * this.fly.drag);
    this.finger.x = x;
    this.finger.y = y;
  }

  steer(dx, dy) {
    if (this.phase !== "fly") return;
    this.at.x = Phaser.Math.Clamp(this.at.x + dx, 34, W - 34);
    this.at.y = Phaser.Math.Clamp(this.at.y + dy, TOP, BOTTOM);
  }

  loop() {
    if (this.phase !== "fly" || this.loopWait > 0) return;
    this.loopLeft = this.fly.loopTime;
    this.sliced.clear();
    this.loopWait = this.fly.loopEvery;
    audio.play("loop");
  }

  bomb() {
    if (this.phase !== "fly" || this.run.bombs < 1 || this.bombing) return;
    this.run.bombs--;
    this.bombing = true;
    audio.play("whistle");
    const b = this.add.image(this.plane.x, this.plane.y, "bomb").setScale(0.9).setDepth(20);
    this.tweens.add({ targets: b, x: W / 2, y: 330, scale: 0.35, duration: 480, ease: "Quad.easeIn", onComplete: () => {
      b.destroy();
      this.bombing = false;
      this.flash.setAlpha(0.85);
      this.tweens.add({ targets: this.flash, alpha: 0, duration: 420 });
      this.cameras.main.shake(420, 0.012);
      for (let i = 0; i < 16; i++) this.blast(between(30, W - 30), between(90, 620), 0.8, false);
      audio.play("boom");
      for (const o of this.live.orb) o.setActive(false);
      this.bolts += this.fly.lightning;
      this.boltIn = 0.35;
      for (const e of [...this.enemies]) if (e.pic.y > -20) this.damage(e, this.fly.bombDamage * Math.max(1, this.thick * 0.7) * (BOMB_DODGE[e.kind] ?? 1), true);
      if (this.boss && !this.boss.under) {
        const guns = this.boss.guns.filter((g) => g.hp > 0);
        for (const g of guns) this.hurtBoss((this.fly.bombDamage * 2) / guns.length, g);
      }
    } });
  }

  // Somebody's talking to you: all sound off or on, and the game goes on.
  mute() {
    const on = !store.get("sound");
    store.set("sound", on);
    audio.setEnabled(on);
    this.showMute();
    audio.play("pop");
  }

  showMute() {
    const on = store.get("sound");
    this.muteText.setText(on ? "🔊" : "🔇").setAlpha(on ? 0.65 : 1);
  }

  pause() {
    if (this.phase === "down" || !this.scene.isActive()) return;
    this.finger = null;
    audio.play("pop");
    this.scene.pause();
    this.scene.launch("Pause");
  }

  // QUIT on the pause screen: the score counts.
  quit() {
    this.finish();
  }

  // ---- waves ----

  launchWaves(dt) {
    if (this.boss || (this.waveIn -= dt) > 0) return;
    const { waves } = this.mission;
    if (this.nextWave < waves.length) {
      const [gap, kind, flight, count, x = 0.5] = waves[this.nextWave++];
      this.addWave(kind, flight, count, x);
      this.waveIn = gap / Math.min(1.45, 0.8 + this.tough * 0.2);
      if (this.nextWave === waves.length) this.waveIn += 2;
    } else if (!this.enemies.some((e) => !e.sea)) this.startBoss();
  }

  addWave(kind, flight, count, x = 0.5) {
    if (flight === "behind") this.warnBehind(x * W);
    if (["scout", "stinger"].includes(kind)) count = Math.round(count * (this.course.more ?? 1));
    const squad = kind === "red" ? { left: count, got: 0, count } : null;
    for (let i = 0; i < count; i++) this.addEnemy(kind, flight, i, count, x, squad);
  }

  // Planes are about to come up from below: say so, and show where.
  warnBehind(x) {
    const words = text(this, x, H - 190, "▲ BEHIND YOU! ▲", 22, { color: "#ff9e9e", strokeThickness: 6 }).setDepth(55);
    words.x = Phaser.Math.Clamp(x, words.width / 2 + 8, W - words.width / 2 - 8);
    this.tweens.add({ targets: words, alpha: 0.25, duration: 170, yoyo: true, repeat: 3, onComplete: () => words.destroy() });
    audio.play("warn");
  }

  addEnemy(kind, flight, i, count, x, squad = null) {
    const k = ENEMIES[kind];
    const pic = this.add.image(-200, -200, kind).setScale(0.5).setDepth(k.sea ? 3 : 9).setRotation(DOWN);
    const e = { kind, ...k, flight, i, k: i - (count - 1) / 2, x0: x * W, pic, t: 0, squad, flash: 0, side: x > 0.5 ? -1 : 1,
      hp: k.hp > 1 ? Math.round(k.hp * this.thick * (k.hp > 5 ? this.course.tough ?? 1 : this.course.little ?? 1)) : Math.max(1, Math.floor(this.thick * (this.course.little ?? 1))), fireIn: between(0.7, 1 + k.fire), barrels: [] };
    if (!k.sea) e.shade = this.shadow(kind);
    const guns = { gunboat: [14], destroyer: [40, -52], bunker: [0] }[kind] ?? []; // ships come nose down
    e.barrels = guns.map((dy) => ({ dy, pic: this.add.image(-200, -200, "barrel").setOrigin(0.5, 0.65).setScale(0.5).setDepth(3.5) }));
    if (kind === "bunker") {
      e.island = this.addIsland(e.x0, -130, 0.36);
      this.islandIn = 5;
    }
    this.enemies.push(e);
    return e;
  }

  // Where an enemy is, t seconds into its flight.
  flightAt(e) {
    const fast = Math.min(1.35, 0.9 + this.tough * 0.12);
    const t = e.t * fast;
    const late = t - e.i * 0.3; // planes in a string follow one behind the other
    switch (e.flight) {
      case "vee": return [e.x0 + e.k * 50, -40 - Math.abs(e.k) * 38 + t * 165];
      case "line": return [e.x0 + e.k * 190 + Math.sin(t * 0.7) * 30, -70 + t * 58];
      case "weave": return [e.x0 + Math.sin(late * 2.1) * 115, -40 + late * 160];
      case "left": return [-40 + late * 185, 95 + 230 * Math.sin(Math.max(0, late) * 0.95)];
      case "right": return [W + 40 - late * 185, 95 + 230 * Math.sin(Math.max(0, late) * 0.95)];
      case "loop": {
        const [r, v, y] = [78, 230, 330];
        const s = late * v - (y + 40);
        const round = Math.PI * 2 * r;
        if (s < 0) return [e.x0 - e.side * r, y + s];
        if (s < round) return [e.x0 - e.side * Math.cos(s / r) * r, y + Math.sin(s / r) * r];
        return [e.x0 - e.side * r, y + s - round];
      }
      case "hover": return [e.x0 + e.k * 140 + Math.sin(t * 1.1 + e.i) * 55, Math.min(170 + (e.i % 2) * 60, -50 + t * 150) + Math.max(0, t - 9) ** 2 * 120];
      // waits at the top, taking aim, then goes for where you are
      case "dive": {
        const aim = 1.5 + e.i * 0.35;
        if (e.t < aim) return [e.x0 + e.k * 110 + Math.sin(e.t * 9) * 3, Math.min(130, -50 + e.t * 190)];
        e.dive ??= { x: e.pic.x, y: e.pic.y, a: this.aim(e.pic.x, e.pic.y) };
        const s = e.t - aim;
        const far = (s * 260 + s * s * 260) * fast;
        return [e.dive.x + Math.cos(e.dive.a) * far, e.dive.y + Math.sin(e.dive.a) * far];
      }
      case "behind": return [e.x0 + e.k * 62, H + 60 + Math.abs(e.k) * 34 - Math.max(0, e.t - 1.2) * 250 * fast];
      default: return [e.x0 + e.k * 130, -120 + e.t * (e.kind === "bunker" ? SCROLL : SCROLL + 14)];
    }
  }

  moveEnemy(e, dt) {
    const { pic } = e;
    e.t += dt;
    const [x, y] = this.flightAt(e);
    const [dx, dy] = [x - pic.x, y - pic.y];
    pic.setPosition(x, y);
    if (!e.sea && ["left", "right", "weave", "loop"].includes(e.flight) && e.t > 0.05 && Math.hypot(dx, dy) < 60) pic.rotation = Math.atan2(dy, dx) + Math.PI / 2;
    if (e.flight === "dive") pic.rotation = (e.dive?.a ?? this.aim(x, y)) + Math.PI / 2;
    if (e.kind === "slipper" && e.dive) pic.rotation = e.t * 11; // end over end
    if (e.flight === "behind") pic.rotation = 0;
    if (e.kind === "mine") pic.rotation = e.t * 0.7 + e.i;
    if (e.kind === "sub") { // up for a while, then under
      const up = Phaser.Math.Clamp(Math.sin(e.t * 1.25 + e.i * 1.4 - 0.6) * 3 + 1.4, 0, 1);
      e.under = up < 0.5;
      pic.setAlpha(0.22 + up * 0.78);
      if (e.under) e.fireIn = Math.max(e.fireIn, 0.35);
      else if (Math.random() < dt * 8) this.wake.emitParticleAt(x + between(-10, 10), y + between(-50, 50));
    }
    if ((e.flash -= dt) > 0) pic.setTintFill(0xffffff);
    else pic.clearTint();
    e.shade?.setPosition(x + 30, y + 42).setRotation(pic.rotation);
    if (e.kind === "gunboat" || e.kind === "destroyer") if (Math.random() < dt * 14) this.wake.emitParticleAt(x + between(-10, 10), y - e.size[1] * 0.9);
    for (const b of e.barrels) b.pic.setPosition(x, y + b.dy).setRotation(this.aim(x, y + b.dy) + Math.PI / 2);

    if (e.fire && y > 30 && y < H * 0.62 && (e.fireIn -= dt) <= 0 && this.phase === "fly") {
      e.fireIn = (e.fire * between(0.85, 1.2)) / Math.min(2, this.tough) / (this.course.fire ?? 1);
      const wide = this.tough > 1.9; // later on they shoot in fans
      if (e.kind === "bomber") (wide ? [-0.6, -0.3, 0, 0.3, 0.6] : [-0.32, 0, 0.32]).forEach((a) => this.orb(x, y + 30, this.aim(x, y + 30) + a));
      else if (e.barrels.length) e.barrels.forEach((b) => this.orb(x, y + b.dy, this.aim(x, y + b.dy)));
      else if (e.kind === "sub" || (e.kind === "ace" && wide)) [-0.25, 0, 0.25].forEach((a) => this.orb(x, y, this.aim(x, y) + a));
      else if (e.kind === "ace" || Math.random() < 0.4 + this.tough * 0.15) this.orb(x, y + 14, this.aim(x, y));
    }
    // gone off the bottom or a side
    const across = (e.flight === "left" && x > W + 50) || (e.flight === "right" && x < -50);
    const out = (e.dive && (x < -60 || x > W + 60 || y < -60)) || (e.flight === "behind" && y < -60);
    if ((y > H + 100 && e.flight !== "behind") || across || out) this.remove(e, false);
  }

  remove(e, shot) {
    e.gone = true;
    for (const p of [e.pic, e.shade, ...e.barrels.map((b) => b.pic)]) p?.destroy();
    if (!e.squad) return;
    e.squad.left--;
    if (shot) e.squad.got++;
    if (e.squad.left === 0 && e.squad.got === e.squad.count) {
      this.score(POINTS.power);
      floatText(this, Phaser.Math.Clamp(e.pic.x, 120, W - 120), Math.max(120, e.pic.y - 30), "RED SQUADRON DOWN!", "#ff9e9e", 24);
      this.dropPower(e.pic.x, e.pic.y);
    }
  }

  aim(x, y) {
    return Math.atan2(this.plane.y - y, this.plane.x - x);
  }

  orb(x, y, angle, speed = Math.min(330, 195 + this.tough * 40)) {
    const o = this.take("orb", x, y);
    o.vx = Math.cos(angle) * speed;
    o.vy = Math.sin(angle) * speed;
  }

  // ---- bosses ----

  startBoss() {
    const b = BOSSES[this.mission.boss];
    const tough = bossToughness(this.run.mission);
    const gunHp = Math.round(b.gunHp * tough * this.course.boss);
    // two tricks at first, and one more every region
    const tricks = [...new Set([...(this.mission.boss === "king" ? [] : this.course.tricks ?? []), ...b.tricks])].slice(0, b.all ? 99 : 2 + Math.floor(this.run.mission / REGION_SIZE));
    const pic = this.add.image(W / 2, -220, this.mission.boss + "-bare").setScale(0.5).setDepth(b.sea ? 3 : 8).setRotation(DOWN);
    this.boss = { ...b, kind: this.mission.boss, pic, t: 0, dinks: 0, volley: 2.5, special: 4.5, turn: 0, flash: 0, sway: 0, later: [], diveIn: 9, under: false,
      tricks,
      shade: b.sea ? null : this.shadow(this.mission.boss),
      // drawn nose up, flying nose down, so its guns turn round with it
      gunBars: this.add.graphics().setDepth(15),
      // falling apart: the holes burnt in it, how far it leans, and the face it pulls
      holes: [], lean: 0, leanTo: 0, mood: 0, facePic: this.add.image(W / 2, -220, facePic(this, this.mission.boss, this.faceOf)).setOrigin(0.5, FACE_MIDDLE).setScale((b.face[2] / 120) * 0.5).setDepth(pic.depth + 0.6),
      guns: b.guns.map(([dx, dy]) => ({ dx: -dx, dy: -dy, at: [-dx, -dy], hp: gunHp, max: gunHp, flash: 0, wait: 0, pic: this.add.image(-200, -200, "biggun").setOrigin(0.5, 0.55).setScale(0.62).setDepth(pic.depth + 0.5) })) };
    this.say(b.name, `${b.line}\nSHOOT OUT ALL ITS GUNS!`, 3.2);
    this.bossName.setText(b.name);
    audio.play("siren");
    this.step = 0;
  }

  moveBoss(dt) {
    const b = this.boss;
    if (!b) return;
    const { pic } = b;
    const angry = b.guns.reduce((n, g) => n + Math.max(0, g.hp / g.max), 0) < b.guns.length / 2; // half its guns' health is gone
    b.t += dt;
    if (b.t > 3) b.sway += dt * (angry ? 0.75 : 0.5); // added up, so speeding up never makes it jump
    const y = Math.min(b.y, -220 + b.t * 150);
    pic.setPosition(W / 2 + Math.sin(b.sway) * Math.max(20, W / 2 - b.size[0] - 30), y + Math.sin(b.t * 1.2) * 7);
    // it leans towards the side that has lost the most, and everything on it leans along
    b.lean += (b.leanTo - b.lean) * Math.min(1, dt * 2);
    pic.setRotation(DOWN + b.lean);
    for (const g of b.guns) [g.dx, g.dy] = this.onIt(b, ...g.at);
    for (const h of b.holes) h.pic.setPosition(...this.onIt(b, ...h.at, true)).setRotation(h.turn + b.lean).setAlpha(pic.alpha);
    b.facePic.setPosition(...this.onIt(b, b.face[0], b.face[1], true)).setRotation(b.lean + (b.mood > 1 ? Math.sin(b.t * 22) * 0.09 : 0)).setAlpha(pic.alpha);
    if ((b.flash -= dt) > 0) pic.setTint(0xffb0a0);
    else pic.clearTint();
    b.shade?.setPosition(pic.x + 44, pic.y + 60).setRotation(pic.rotation);
    if (b.sea && !b.under && Math.random() < dt * 20) this.wake.emitParticleAt(pic.x + between(-30, 30), pic.y - 150);
    if (angry && Math.random() < dt * 9) this.smoke.emitParticleAt(pic.x + between(-0.6, 0.6) * b.size[0], pic.y + between(-0.6, 0.6) * b.size[1]);

    if (b.dives && b.t > 4 && (b.diveIn -= dt) <= 0) { // the submarine goes under for a bit
      b.under = !b.under;
      b.diveIn = b.under ? 2.2 : angry ? 6 : 8;
      audio.play("splash");
      this.tweens.add({ targets: [pic, ...b.guns.filter((g) => g.hp > 0).map((g) => g.pic)], alpha: b.under ? 0.2 : 1, duration: 450 });
    }
    // its life: one piece for each gun, in the order they sit from left to right (front to back on a ship)
    this.bossBar.clear();
    const wide = (W - 200) / b.guns.length;
    [...b.guns].sort((a, c) => a.dx - c.dx || a.dy - c.dy).forEach((g, i) => {
      const x = 100 + i * wide;
      this.bossBar.fillStyle(0x14202b).fillRoundedRect(x + 1, 83, wide - 2, 16, 5);
      if (g.hp <= 0) return;
      this.bossBar.fillStyle(g.flash > 0 ? 0xffffff : angry ? 0xff5a3c : 0xf2b632).fillRoundedRect(x + 4, 86, Math.max(4, (wide - 8) * (g.hp / g.max)), 10, 2);
    });

    const guns = b.guns.filter((g) => g.hp > 0);
    b.gunBars.clear();
    for (const g of b.guns) if (g.hp <= 0 && !b.under && Math.random() < dt * 5) this.smoke.emitParticleAt(pic.x + g.dx, pic.y + g.dy);
    for (const g of guns) {
      const [gx, gy] = [pic.x + g.dx, pic.y + g.dy];
      if ((g.flash -= dt) > 0) g.pic.setTintFill(0xffffff);
      else g.pic.clearTint();
      if (g.hp < g.max && !b.under) { // how much is left of it, once it's been hit
        b.gunBars.fillStyle(0x14202b).fillRect(gx - 17, gy - 28, 34, 7);
        b.gunBars.fillStyle(0xff5a3c).fillRect(gx - 15, gy - 26, 30 * (g.hp / g.max), 3);
      }
      g.pic.setPosition(gx, gy).setRotation(this.aim(gx, gy) + Math.PI / 2);
      if (g.wait > 0 && !b.under && (g.wait -= dt) <= 0 && this.phase === "fly") {
        this.orb(gx, gy, this.aim(gx, gy));
        this.fire.emitParticleAt(gx, gy, 2);
      }
    }
    if (b.t < 2.4 || this.phase !== "fly") return;
    b.later = b.later.filter((l) => (l.wait -= dt) > 0 || l.shoot());
    // the guns go off one after another
    if (!b.under && (b.volley -= dt) <= 0) {
      b.volley = (angry ? 1.5 : 2.1) / Math.min(1.5, this.tough) / (this.course.fire ?? 1);
      guns.forEach((g, i) => (g.wait = 0.05 + i * 0.16));
    }
    if ((b.special -= dt) > 0 || b.under) return;
    b.special = ((b.rest ?? 1) * (angry ? 3.2 : 4.4) * (1.6 - 0.6 * (guns.length / b.guns.length))) / Math.min(1.35, 0.85 + this.tough * 0.15);
    this.trick(b, b.tricks[b.turn % b.tricks.length], b.turn++);
  }

  // A boss's special attacks. b.later holds shots still to come.
  trick(b, kind, turn) {
    const nose = () => [b.pic.x, b.pic.y + b.size[1] * 0.5];
    const later = (wait, shoot) => b.later.push({ wait, shoot: () => void (b.under || shoot()) });
    const [x, y] = nose();
    if (kind === "slippers") this.addWave("slipper", "dive", 4);
    else if (kind === "planes") this.addWave(turn % 3 === 2 ? "red" : "scout", turn % 2 ? "left" : "right", 5);
    else if (kind === "aces") this.addWave("ace", "hover", 2);
    else if (kind === "stingers") this.addWave("stinger", "dive", 3);
    else if (kind === "behind") this.addWave("scout", "behind", 3, Phaser.Math.Clamp(this.plane.x / W, 0.2, 0.8));
    else if (kind === "mines") this.addWave("mine", "line", 2);
    else if (kind === "ring") { // two rings, each with a gap to slip through
      for (const wait of [0, 0.7]) later(wait, () => this.ring(...nose(), 20, 185, this.aim(...nose()) + between(-0.5, 0.5)));
    } else if (kind === "fans") {
      for (let n = 0; n < 3; n++) later(n * 0.45, () => {
        const a = this.aim(...nose());
        const wide = n % 2 ? [-0.45, -0.15, 0.15, 0.45] : [-0.6, -0.3, 0, 0.3, 0.6];
        wide.forEach((w) => this.orb(...nose(), a + w));
      });
    } else if (kind === "spiral") {
      const way = turn % 2 ? 1 : -1;
      for (let n = 0; n < 26; n++) later(n * 0.075, () => [0, Math.PI].forEach((half) => this.orb(...nose(), half + way * n * 0.33, 170)));
    } else { // a wall of shots across the screen with one way through
      const gap = Phaser.Math.Clamp(this.plane.x + between(-170, 170), 80, W - 80);
      for (let wx = 14; wx < W; wx += 32) if (Math.abs(wx - gap) > 58) this.orb(wx, y, Math.PI / 2, 165);
    }
    if (["ring", "wall", "fans", "spiral"].includes(kind)) this.fire.emitParticleAt(x, y, 10);
    audio.play("launch");
  }

  // A ring of shots. gap: the angle left open.
  ring(x, y, count, speed, gap) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      if (gap === undefined || Math.abs(Phaser.Math.Angle.Wrap(a - gap)) > 0.3) this.orb(x, y, a, speed);
    }
  }

  // Where a spot on the boss is now that it leans: from its middle, or on the screen.
  onIt(b, x, y, onScreen = false) {
    const [s, c] = [Math.sin(b.lean), Math.cos(b.lean)];
    const [dx, dy] = [x * c - y * s, x * s + y * c];
    return onScreen ? [b.pic.x + dx, b.pic.y + dy] : [dx, dy];
  }

  // A gun is gone, and a piece of the boss with it: a hole, bits flying, a lean, and a new face.
  wound(b, gun, left) {
    const [x, y] = [b.pic.x + gun.dx, b.pic.y + gun.dy];
    this.shards(b, x, y, 7);
    b.holes.push({ at: gun.at, turn: between(0, 6), pic: this.add.image(x, y, "hole").setScale(between(0.48, 0.6)).setDepth(b.pic.depth + 0.4) });
    const lost = b.guns.filter((g) => g.hp <= 0).reduce((n, g) => n + Math.sign(g.at[0]), 0);
    b.leanTo = Phaser.Math.Clamp(lost * (b.sea ? 0.03 : 0.05), -0.15, 0.15) + (b.sea ? 0 : between(-0.03, 0.03));
    const mood = left <= 1 ? 2 : left <= b.guns.length / 2 ? 1 : 0;
    if (mood > b.mood) {
      b.mood = mood;
      b.facePic.setTexture(facePic(this, b.kind, this.faceOf, mood));
    }
    if (b.mends?.includes(left)) this.dropPower(x, y + 60, "repair");
    if (b.says?.[left]) this.say("", b.says[left], 2.2);
  }

  // Bits of metal tumbling away.
  shards(b, x, y, count) {
    for (let i = 0; i < count; i++) {
      const bit = this.add.image(x, y, "shard" + (i % 2)).setTint(pick(b.paint)).setScale(between(0.35, 0.75)).setAngle(between(0, 360)).setDepth(21);
      const a = between(0, Math.PI * 2);
      const far = between(60, 170);
      this.tweens.add({ targets: bit, x: x + Math.cos(a) * far, duration: 1100, ease: "Quad.easeOut" });
      this.tweens.add({ targets: bit, y: y + Math.sin(a) * far * 0.6 + 150, angle: bit.angle + between(-600, 600), alpha: { value: 0, delay: 700, duration: 400 }, duration: 1100, ease: "Quad.easeIn", onComplete: () => bit.destroy() });
    }
  }

  // The end of a boss: it breaks into pieces that drift apart and fall, one after another.
  breakUp(b) {
    const { pic } = b;
    const { width: w, height: h } = pic.frame;
    const [cols, rows] = w > h ? [4, 2] : [2, 4];
    const order = Phaser.Utils.Array.Shuffle(Array.from({ length: cols * rows }, (_, i) => i));
    order.forEach((n, i) => {
      const [c, r] = [n % cols, Math.floor(n / cols)];
      const [cx, cy] = [((c + 0.5) / cols) * w, ((r + 0.5) / rows) * h];
      const from = [(cx - w / 2) * pic.scale, (cy - h / 2) * pic.scale];
      const [s, k] = [Math.sin(pic.rotation), Math.cos(pic.rotation)];
      const [dx, dy] = [from[0] * k - from[1] * s, from[0] * s + from[1] * k];
      const piece = this.add.image(pic.x + dx, pic.y + dy, b.kind + "-bare").setOrigin(cx / w, cy / h).setCrop((c * w) / cols, (r * h) / rows, w / cols, h / rows).setScale(pic.scale).setRotation(pic.rotation).setDepth(pic.depth);
      const wait = 500 + i * 130;
      this.time.delayedCall(wait, () => {
        this.blast(piece.x, piece.y, 1.3);
        this.shards(b, piece.x, piece.y, 3);
      });
      this.tweens.add({ targets: piece, x: piece.x + dx * 0.12, y: piece.y + dy * 0.12, duration: wait, ease: "Sine.easeOut" });
      this.tweens.add({ targets: piece, x: piece.x + dx * 0.9 + between(-20, 20), y: piece.y + dy * 0.7 + (b.sea ? 50 : 160), angle: piece.angle + between(-70, 70), scale: pic.scale * (b.sea ? 0.85 : 0.45), alpha: 0, delay: wait, duration: 1300, ease: "Quad.easeIn", onComplete: () => piece.destroy() });
    });
    for (const o of [pic, ...b.holes.map((h) => h.pic)]) o.destroy();
    // the face is the last to go
    const face = b.facePic;
    if (face && b.trophy) this.takeFace(b, face);
    else if (face) this.tweens.add({ targets: face, y: face.y + 260, angle: 400, scale: face.scale * 0.5, alpha: 0, delay: 1300, duration: 1100, ease: "Quad.easeIn", onComplete: () => face.destroy() });
    if (b.sea) audio.play("splash");
  }

  // The right plane won: its face tears loose, comes to you, and is mounted as the mission's medal.
  takeFace(b, face) {
    face.setDepth(60);
    this.tweens.add({ targets: face, x: face.x + 5, duration: 45, yoyo: true, repeat: 8 });
    this.time.delayedCall(850, () => {
      audio.play("clang");
      this.shards(b, face.x, face.y, 8);
      this.tweens.add({ targets: face, x: W / 2, y: 192, scale: 0.7, angle: 720, duration: 750, ease: "Cubic.easeInOut", onComplete: () => {
        face.destroy();
        audio.play("clang");
        const flash = this.add.image(W / 2, 192, "boom0").setDepth(59).setScale(1);
        this.tweens.add({ targets: flash, scale: 5, alpha: 0, duration: 450, onComplete: () => flash.destroy() });
        const pic = this.add.image(W / 2, 192, medalPic(this, b.kind, this.faceOf)).setDepth(61).setScale(1.5);
        this.tweens.add({ targets: pic, scale: 0.85, duration: 300, ease: "Back.easeOut" });
      } });
    });
  }

  // The guns are its life: it can only be hurt through them, and it goes down with the last one.
  hurtBoss(damage, gun) {
    const b = this.boss;
    gun.flash = 0.05;
    b.dinks = 0;
    if ((gun.hp -= damage) > 0) return;
    const [x, y] = [b.pic.x + gun.dx, b.pic.y + gun.dy];
    gun.pic.destroy();
    b.flash = 0.25; // the whole boss feels it
    this.blast(x, y, 1);
    this.coins(x, y, 3);
    this.score(500);
    const left = b.guns.filter((g) => g.hp > 0).length;
    const words = left > 1 ? `GUN DOWN! ${left} TO GO` : left ? "ONE GUN LEFT!" : "ALL GUNS OUT!";
    floatText(this, Phaser.Math.Clamp(x, 150, W - 150), y, words, "#ffe066", left > 1 ? 24 : 32);
    this.wound(b, gun, left);
    if (!left) this.bossDown();
  }

  // A shot that hits the boss anywhere else bounces off.
  dink(x, y) {
    const b = this.boss;
    this.sparks.emitParticleAt(x, y, 1);
    if (++b.dinks % 40 === 0) floatText(this, Phaser.Math.Clamp(b.pic.x, 150, W - 150), b.pic.y + b.size[1] * 0.6, "AIM FOR THE GUNS!", "#8fe3ff", 24);
  }

  bossDown() {
    const b = this.boss;
    this.boss = null;
    this.phase = "won";
    store.reach(this.run.mission + 2); // the next one is open
    const medal = this.course.plane === this.fly.key && store.winMedal(this.run.mission); // the right plane, for the first time
    this.run.bosses++;
    this.finger = null;
    this.bossBar.clear();
    b.gunBars.destroy();
    this.bubble.setVisible(false);
    this.bolts = 0;
    this.bossName.setText("");
    for (const o of this.live.orb) o.setActive(false);
    for (const e of [...this.enemies]) if (!e.gone) this.destroyEnemy(e);
    const { x, y } = b.pic;
    for (let i = 0; i < 5; i++) this.time.delayedCall(i * 100, () => this.blast(x + between(-1, 1) * b.size[0], y + between(-1, 1) * b.size[1], 1.3));
    b.trophy = medal;
    this.breakUp(b);
    b.shade?.destroy();
    this.cameras.main.shake(900, 0.012);
    this.coins(x, y, 14);
    this.score(b.points + POINTS.mission);
    if (this.run.extra) return this.gameWon(b);
    const last = medal && store.allMedals() && !store.get("extra"); // that was the last medal
    this.time.delayedCall(1300, () => {
      this.say(b.kind === "king" ? "YOU SAVED THE SKY!" : "MISSION COMPLETE!", `${b.name} IS SCRAP\n+${(b.points + POINTS.mission).toLocaleString("en-US")}`, 9);
      audio.play("fanfare");
      if (this.course.plane !== this.fly.key) return;
      const extra = Math.round((this.run.coins - this.coinsBefore) * RIGHT_PLANE_BONUS);
      this.run.coins += extra;
      this.small.setText(`${this.small.text}\nRIGHT PLANE BONUS: +${extra} COINS${medal ? "\nYOU TOOK ITS FACE FOR A MEDAL!" : ""}`);
    });
    if (last) { // it all looks like any other win, and then the lights go out
      this.time.delayedCall(3900, () => this.scene.start("Extra", { ...store.bank(this.run), health: 1 }));
      return;
    }
    this.time.delayedCall(3400, () => (this.leaving = true));
    this.time.delayedCall(4700, () => {
      const r = store.bank(this.run); // the coins and pilots are yours now, to spend before the next one
      this.scene.start("Day", { ...r, mission: r.mission + 1, hp: undefined, health: (r.hp + this.fly.repairBetween) / this.fly.hp });
    });
  }

  // The extra mission is won, and the game with it.
  gameWon(b) {
    store.bank(this.run);
    store.recordRun(this.run.score, this.run.mission + 1);
    store.winGame();
    this.cameras.main.shake(2200, 0.014);
    this.time.delayedCall(1700, () => {
      this.say("SHE'S GROUNDED!", `${b.name} IS SCRAP\n+${(b.points + POINTS.mission).toLocaleString("en-US")}`, 9);
      audio.play("fanfare");
    });
    this.time.delayedCall(4200, () => (this.leaving = true));
    this.time.delayedCall(5600, () => this.scene.start("Ending", { score: this.run.score, pilots: this.run.pilots }));
  }

  // ---- hits ----

  score(points) {
    this.run.score += points;
  }

  blast(x, y, k = 1, noise = true) {
    const boom = this.add.image(x, y, "boom0").setScale(0.62 * k).setAngle(between(0, 360)).setDepth(22);
    for (let i = 1; i < 4; i++) this.time.delayedCall(i * 75, () => boom.setTexture("boom" + i));
    this.time.delayedCall(320, () => boom.destroy());
    this.smoke.emitParticleAt(x, y, Math.round(4 * k));
    this.sparks.emitParticleAt(x, y, Math.round(10 * k));
    if (noise) audio.play("bang");
  }

  damage(e, amount, bombed = false) {
    if (e.gone) return;
    e.hp -= amount;
    if (e.hp <= 0) return this.destroyEnemy(e, bombed);
    e.flash = 0.05;
    audio.play("hit");
  }

  destroyEnemy(e, bombed = false) {
    const { x, y } = e.pic;
    const big = e.points >= 800;
    this.score(e.points);
    if (e.points >= 250) floatText(this, x, y, String(e.points), "#ffe066", 24);
    this.blast(x, y, big ? 2.4 : e.sea || e.kind === "ace" ? 1.4 : 0.8);
    if (big) {
      audio.play("boom");
      this.cameras.main.shake(200, 0.006);
      [-1, 1].forEach((d) => this.blast(x + d * e.size[0] * 0.7, y + d * e.size[1] * 0.6, 1.2, false));
    }
    if (e.coins || Math.random() < 0.2) this.coins(x, y, e.coins || 1);
    if (e.kind === "mine" && !bombed && this.phase === "fly") this.ring(x, y, this.tough > 1.9 ? 12 : 8, 150);
    if (e.sea) { // the burnt-out ship stays behind
      const wreck = this.add.image(x, y, e.kind + "-wreck").setScale(0.5).setDepth(2).setRotation(e.pic.rotation);
      this.scenery.push({ pic: wreck, v: SCROLL, smokes: true });
      if (e.kind !== "bunker") {
        this.tweens.add({ targets: wreck, angle: wreck.angle + Phaser.Math.Between(-14, 14), alpha: 0.75, duration: 2500 });
        audio.play("splash");
      }
    } else if (e.kind === "bomber" || Math.random() < 0.14) this.bailOut(x, y); // nobody gets hurt
    this.remove(e, true);
  }

  // A grumpy pilot floats down. Catch him for points.
  bailOut(x, y) {
    const pic = this.add.image(Phaser.Math.Clamp(x, 40, W - 40), y, "chute").setScale(0.5).setDepth(10);
    pic.vx = 0;
    pic.vy = 95;
    pic.sway = between(0, 6);
    this.live.chute.push(pic);
  }

  coins(x, y, count) {
    for (let i = 0; i < count; i++) {
      const c = this.add.image(x, y, "coin").setScale(0.5).setDepth(10);
      c.vx = between(-130, 130);
      c.vy = between(-160, 40);
      this.live.coin.push(c);
    }
  }

  dropPower(x, y, kind = DROPS[this.run.drops++ % DROPS.length]) {
    const d = this.add.image(Phaser.Math.Clamp(x, 50, W - 50), Phaser.Math.Clamp(y, 60, 560), "drop-" + kind).setScale(0.6).setDepth(10);
    d.kind = kind;
    d.vx = d.x < W / 2 ? 45 : -45;
    d.vy = 70;
    this.live.drop.push(d);
  }

  getPower(kind) {
    const r = this.run;
    let words;
    if (kind === "guns" && r.guns < this.fly.guns.length - 1) {
      r.guns++;
      words = r.guns === this.fly.guns.length - 1 ? "FULL POWER!" : "MORE GUNS!";
    } else if (kind === "wings" && r.wings.includes(false)) {
      this.callWingmen();
      words = "WINGMEN!";
    } else if (kind === "repair" && r.hp < this.fly.hp) {
      r.hp = Math.min(this.fly.hp, r.hp + 2);
      words = "PATCHED UP!";
    } else if (kind === "bomb" && r.bombs < this.fly.maxBombs) {
      r.bombs++;
      words = "BOMB!";
    } else {
      this.score(1000);
      words = "+1,000";
    }
    floatText(this, this.plane.x, this.plane.y - 50, words, "#8fe3ff", 28);
    audio.play("power");
  }

  callWingmen() {
    this.wingmen.forEach((w, i) => {
      if (!this.run.wings[i]) w.pic.setPosition(this.plane.x + w.dx * 3, H + 60);
    });
    this.run.wings = this.run.wings.map(() => true);
  }

  // Enough pilots aboard: they mend the plane, or find a bomb, or just cheer.
  crewHelps() {
    const r = this.run;
    let words = "FULL CREW! +1,000";
    if (r.hp < this.fly.hp) {
      r.hp++;
      words = "THE CREW FIXED IT!\n+1 HEALTH";
    } else if (r.bombs < this.fly.maxBombs) {
      r.bombs++;
      words = "THE CREW FOUND A BOMB!";
    } else this.score(1000);
    floatText(this, Phaser.Math.Clamp(this.plane.x, 150, W - 150), this.plane.y - 84, words, "#8fe3ff", 26);
    audio.play("power");
  }

  take(key, x, y) {
    const pic = this.spare[key].pop() ?? this.add.image(0, 0, key).setScale(0.5).setDepth(key === "shot" ? 7 : 14);
    this.live[key].push(pic);
    return pic.setPosition(x, y).setActive(true).setVisible(true);
  }

  // Moves everything in a list, and puts away what's used up or off the screen.
  sweep(key, dt) {
    this.live[key] = this.live[key].filter((o) => {
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      if (o.active && o.y > -40 && o.y < H + 40 && o.x > -40 && o.x < W + 40) return true;
      if (this.spare[key]) this.spare[key].push(o.setActive(false).setVisible(false));
      else o.destroy();
      return false;
    });
  }

  shoot() {
    const [px, py] = [this.plane.x, this.plane.y];
    const add = (x, y, deg) => {
      const s = this.take("shot", x, y);
      const a = Phaser.Math.DegToRad(deg);
      s.vx = Math.sin(a) * this.fly.shotSpeed;
      s.vy = -Math.cos(a) * this.fly.shotSpeed;
      s.setRotation(a).clearTint();
      s.power = this.fly.power;
      s.home = s.hunts = false;
      return s;
    };
    for (const [dx, deg] of this.fly.guns[this.run.guns]) add(px + dx, py - 26 + Math.abs(dx) * 0.5, deg);
    this.wingmen.forEach((w, i) => {
      if (!this.run.wings[i]) return;
      const s = add(w.pic.x, w.pic.y - 16, this.fly.leader ? this.wingAim(w.pic) : 0);
      if (this.fly.leader) s.hunts = true;
    });
    audio.shoot(this.fly.key);
  }

  // ---- the planes' specials ----

  // The Dandelion's wingmen pick their own target: the nearest plane ahead, up to 40 degrees off. In degrees.
  wingAim({ x, y }) {
    const targets = this.enemies.filter((e) => !e.gone && !e.sea).map((e) => e.pic);
    let [best, near] = [0, 560];
    for (const t of targets) {
      const a = Phaser.Math.RadToDeg(Math.atan2(t.x - x, y - t.y));
      const far = Math.hypot(t.x - x, t.y - y);
      if (t.y > 0 && Math.abs(a) < 40 && far < near) [best, near] = [a, far];
    }
    return best;
  }

  specials(dt) {
    const { x, y } = this.plane;
    // the Porcupine: quills that turn towards the nearest plane or ship (not bosses)
    if (this.fly.quills && (this.quillIn -= dt) <= 0) {
      this.quillIn = this.fly.quills;
      for (const d of [-1, 1]) {
        const s = this.take("shot", x + d * 22, y);
        s.setTint(0x9fffb0);
        Object.assign(s, { vx: d * 420, vy: -520, power: 2 * Math.max(1, this.thick * 0.6), home: true, hunts: false });
      }
    }
    for (const s of this.live.shot) {
      if (!s.home || !s.active) continue;
      let best = null;
      let near = 420;
      for (const e of this.enemies) {
        if (e.gone || e.under || e.pic.y < 0) continue;
        const far = Math.hypot(e.pic.x - s.x, e.pic.y - s.y);
        if (far < near) [best, near] = [e, far];
      }
      if (best) {
        const now = Math.atan2(s.vy, s.vx);
        const a = Phaser.Math.Angle.RotateTo(now, Math.atan2(best.pic.y - s.y, best.pic.x - s.x), dt * 9);
        [s.vx, s.vy] = [Math.cos(a) * 640, Math.sin(a) * 640];
      }
      s.setRotation(Math.atan2(s.vy, s.vx) + Math.PI / 2);
    }
    // the Hummingbird: its LOOP slices whatever it touches, once each, and swats shots away
    if (this.fly.razor && this.loopLeft > 0) {
      for (const o of this.live.orb) if (Math.hypot(o.x - x, o.y - y) < 62) o.setActive(false);
      for (const e of [...this.enemies]) {
        if (e.gone || e.under || this.sliced.has(e) || Math.abs(e.pic.x - x) > e.size[0] + 40 || Math.abs(e.pic.y - y) > e.size[1] + 40) continue;
        this.sliced.add(e);
        this.sparks.emitParticleAt(e.pic.x, e.pic.y, 14);
        this.damage(e, this.fly.razor);
      }
      const b = this.boss;
      if (b && !b.under && !this.sliced.has(b) && this.onBoss(b, x, y - 20)) {
        this.sliced.add(b);
        this.sparks.emitParticleAt(x, y - 20, 14);
        const far = (g) => Math.hypot(b.pic.x + g.dx - x, b.pic.y + g.dy - y);
        this.hurtBoss(this.fly.razor, b.guns.filter((g) => g.hp > 0).sort((g, k) => far(g) - far(k))[0]); // the nearest gun
      }
    }
    // the Bathtub: the bubble fills up again after it pops
    if (this.fly.bubble) {
      this.bubbleIn = Math.max(0, this.bubbleIn - dt);
      this.bubble.setVisible(this.bubbleIn === 0 && this.loopLeft <= 0).setPosition(x, y).setScale(0.5 + Math.sin(this.clock * 4) * 0.02);
    }
    // the Dandelion: at the top level, lost wingmen fly back
    if (this.fly.leader > 2) {
      if (!this.run.wings.includes(false)) this.wingsIn = 10;
      else if ((this.wingsIn -= dt) <= 0) this.callWingmen();
    }
    // the Thunderbox: lightning after a bomb
    if (this.bolts > 0 && (this.boltIn -= dt) <= 0) {
      this.boltIn = 0.13;
      this.bolts--;
      this.strike();
    }
  }

  strike() {
    const targets = this.enemies.filter((e) => !e.gone && !e.under && e.pic.y > 0 && e.pic.y < H);
    const b = this.boss && !this.boss.under && this.boss.t > 1.4 ? this.boss : null;
    const gun = b && pick(b.guns.filter((g) => g.hp > 0));
    const e = !b && pick(targets);
    if (!b && !e) return;
    const [x, y] = b ? [b.pic.x + gun.dx, b.pic.y + gun.dy] : [e.pic.x, e.pic.y];
    this.zap.clear().setAlpha(1);
    for (const [wide, colour] of [[9, 0x8fb8ff], [3, 0xffffff]]) {
      this.zap.lineStyle(wide, colour, wide > 5 ? 0.5 : 1).beginPath().moveTo(x + 40, -10);
      for (let i = 1; i < 7; i++) this.zap.lineTo(x + 40 * (1 - i / 7) + (i % 2 ? 22 : -22), (y * i) / 7);
      this.zap.lineTo(x, y).strokePath();
    }
    this.tweens.killTweensOf(this.zap);
    this.tweens.add({ targets: this.zap, alpha: 0, duration: 160 });
    this.sparks.emitParticleAt(x, y, 10);
    audio.play("zap");
    const hurt = 14 * Math.max(1, this.thick * 0.5);
    if (b) this.hurtBoss(hurt, gun);
    else this.damage(e, hurt, true);
  }

  // The bubble takes the hit instead.
  popBubble() {
    if (!this.fly.bubble || this.bubbleIn > 0) return false;
    this.bubbleIn = this.fly.bubble;
    this.safe = 0.7;
    this.bubble.setVisible(false);
    this.sparks.emitParticleAt(this.plane.x, this.plane.y, 16);
    // popping, it blows away the shots around it
    for (const o of this.live.orb) if (Math.hypot(o.x - this.plane.x, o.y - this.plane.y) < 150) o.setActive(false);
    floatText(this, this.plane.x, this.plane.y - 50, "POP!", "#8fe3ff", 28);
    audio.play("pop");
    return true;
  }

  checkShots() {
    for (const s of this.live.shot) {
      if (!s.active) continue;
      const e = this.enemies.find((o) => !o.gone && !o.under && o.pic.y > -10 && Math.abs(s.x - o.pic.x) < o.size[0] + 4 && Math.abs(s.y - o.pic.y) < o.size[1] + 6);
      if (e) {
        s.setActive(false);
        this.sparks.emitParticleAt(s.x, s.y, 2);
        const light = ENEMIES[e.kind].hp > 5 && s.power < 2.5 ? this.course.armor ?? 1 : 1;
        const hunted = s.hunts && e.kind === "ace" ? 3 : 1; // the Dandelion's wingmen are after the aces
        this.damage(e, s.power * light * hunted * (e.points <= 200 ? this.fly.small ?? 1 : 1));
        continue;
      }
      const b = this.boss;
      if (!b || b.t < 1.4 || b.under) continue;
      const live = b.guns.filter((g) => g.hp > 0);
      const gun = live.find((g) => Math.hypot(s.x - b.pic.x - g.dx, s.y - b.pic.y - g.dy) < 32);
      // a shot lined up with a gun flies on over the body to reach it
      if (!gun && (!this.onBoss(b, s.x, s.y) || live.some((g) => Math.abs(s.x - b.pic.x - g.dx) < 30 && b.pic.y + g.dy < s.y))) continue;
      s.setActive(false);
      if (!gun) {
        this.dink(s.x, s.y);
        continue;
      }
      this.sparks.emitParticleAt(s.x, s.y, 2);
      this.score(5);
      this.hurtBoss(s.power * (s.power < 2.5 ? this.course.armor ?? 1 : 1), gun);
    }
    this.enemies = this.enemies.filter((e) => !e.gone);
  }

  // The barn and the King are crosses (wings and body); the others are long ovals.
  onBoss(b, x, y) {
    const [dx, dy] = [Math.abs(x - b.pic.x), Math.abs(y - b.pic.y)];
    if (b.size[0] > b.size[1]) return (dx < b.size[0] && dy < 24) || (dx < 20 && dy < 74);
    return (dx / b.size[0]) ** 2 + (dy / b.size[1]) ** 2 < 1;
  }

  checkPlane() {
    const { x, y } = this.plane;
    const near = (o, r) => Math.abs(o.x - x) < r && Math.abs(o.y - y) < r;
    for (const d of this.live.drop) if (d.active && near(d, 46)) { d.setActive(false); this.getPower(d.kind); }
    for (const c of this.live.coin) {
      if (!c.active || !near(c, 34)) continue;
      c.setActive(false);
      this.run.coins++;
      this.score(POINTS.coin);
      audio.play("coin");
    }
    for (const c of this.live.chute) {
      if (!c.active || !near(c, 40)) continue;
      c.setActive(false);
      this.run.pilots++;
      this.score(POINTS.pilot);
      floatText(this, x, y - 46, pick(["GOTCHA! +200", "HOP IN! +200", "SEATBELT ON! +200"]), "#7CFC9A", 24);
      if (this.run.pilots % CREW === 0) this.crewHelps();
      audio.play("pilot");
    }
    if (this.loopLeft > 0) return;
    // a wingman takes the hit meant for him
    this.wingmen.forEach((w, i) => {
      if (!this.run.wings[i] || this.safe > 0) return;
      const o = this.live.orb.find((q) => q.active && Math.hypot(q.x - w.pic.x, q.y - w.pic.y) < 15);
      if (!o) return;
      o.setActive(false);
      this.run.wings = this.run.wings.map((on, k) => on && k !== i);
      this.blast(w.pic.x, w.pic.y, 1);
      this.bailOut(w.pic.x, w.pic.y - 30);
    });
    if (this.safe > 0) return;
    const orb = this.live.orb.find((o) => o.active && Math.abs(o.x - x) < 13 * this.fly.body && Math.abs(o.y - y) < 18 * this.fly.body);
    const rammed = this.enemies.find((e) => !e.sea && Math.abs(e.pic.x - x) < e.size[0] + 9 && Math.abs(e.pic.y - y) < e.size[1] + 11);
    const boss = this.boss && !this.boss.sea && this.onBoss(this.boss, x, y - 14);
    if (!orb && !rammed && !boss) return;
    orb?.setActive(false);
    if (rammed) this.damage(rammed, 10);
    if (!this.popBubble()) this.hit();
  }

  hit() {
    this.run.hp--;
    this.safe = this.fly.safe;
    this.cameras.main.shake(220, 0.012);
    this.flash.setFillStyle(0xff3030).setAlpha(0.35);
    this.tweens.add({ targets: this.flash, alpha: 0, duration: 260, onComplete: () => this.flash.setFillStyle(0xffffff) });
    this.blast(this.plane.x, this.plane.y, 0.6, false);
    audio.play("hurt");
    if (this.run.hp === 1) floatText(this, this.plane.x, this.plane.y - 50, "ONE HIT LEFT!", "#ff9e9e", 28);
    if (this.run.hp > 0) {
      if (this.run.guns > keepGuns(this.run.mission)) { // a hit knocks off a gun too
        this.run.guns--;
        if (this.run.hp > 1) floatText(this, this.plane.x, this.plane.y - 50, "LOST A GUN!", "#ff9e9e", 24);
      }
      return;
    }
    this.phase = "down";
    this.bubble.setVisible(false);
    this.finger = null;
    for (let i = 0; i < 7; i++) this.time.delayedCall(i * 120, () => this.blast(this.plane.x + between(-26, 26), this.plane.y + between(-22, 22), 1.4));
    this.time.delayedCall(700, () => {
      this.plane.setVisible(false);
      this.planeShadow.setVisible(false);
      audio.play("boom");
      this.bailOut(this.plane.x, this.plane.y - 10);
    });
    this.say("SHOT DOWN!", "", 9);
    this.time.delayedCall(2600, () => this.finish());
  }

  finish() {
    const { score, coins, pilots, bosses, mission, extra } = this.run;
    store.bank(this.run);
    const result = store.recordRun(score, mission + 1);
    this.scene.start("Results", { score, coins, pilots, bosses, mission: mission + 1, extra, challenge: store.get("challenge"), ...result });
  }

  // ---- the world ----

  addIsland(x, y, scale = between(0.32, 0.46)) {
    const pic = this.add.image(x, y, ({ ice: "berg", ember: "ember" }[this.mission.sea] ?? "island") + Phaser.Math.Between(0, 3)).setScale(scale).setDepth(0.5);
    this.scenery.push({ pic, v: SCROLL });
    return pic;
  }

  moveWorld(dt) {
    this.sea.tilePositionY -= SCROLL * 2 * dt; // the sea picture is drawn at half size
    if ((this.islandIn -= dt) <= 0) {
      this.islandIn = between(4, 8);
      if (Math.random() < 0.6) this.addIsland(pick([-12, W + 12]), -130);
      else {
        const cloud = this.add.image(between(40, W - 40), -90, "cloud").setScale(between(0.6, 1)).setDepth(6).setAlpha(this.mission.rain ? 0.35 : 0.6);
        this.scenery.push({ pic: cloud, v: SCROLL * 1.9 });
      }
    }
    this.scenery = this.scenery.filter((s) => {
      s.pic.y += s.v * dt;
      if (s.smokes && Math.random() < dt * 5) this.smoke.emitParticleAt(s.pic.x + between(-8, 8), s.pic.y + between(-20, 20));
      if (s.pic.y < H + 140) return true;
      s.pic.destroy();
      return false;
    });
  }

  movePlane(dt) {
    if (this.keys) {
      const v = 420 * dt;
      this.steer((this.keys.right.isDown - this.keys.left.isDown) * v, (this.keys.down.isDown - this.keys.up.isDown) * v);
    }
    if (this.leaving) this.at.y -= 900 * dt;
    const { plane } = this;
    const ease = 1 - Math.exp(-dt * (this.clock < 1 ? 5 : 26));
    const dx = (this.at.x - plane.x) * ease;
    if (this.phase !== "down") plane.setPosition(plane.x + dx, plane.y + (this.at.y - plane.y) * ease);
    this.bank = Phaser.Math.Linear(this.bank || 0, Phaser.Math.Clamp(dx / dt / 900, -1, 1), Math.min(1, dt * 10)) || 0;

    // the loop: up and over, wings flashing past, back where it started
    this.loopLeft = Math.max(0, this.loopLeft - dt);
    this.loopWait = Math.max(0, this.loopWait - dt);
    const k = this.loopLeft > 0 ? 1 - this.loopLeft / this.fly.loopTime : 0;
    const high = Math.sin(k * Math.PI);
    plane.setScale((0.5 - Math.abs(this.bank) * 0.09) * (1 + high * 0.7), 0.5 * Math.cos(k * Math.PI * 2) * (1 + high * 0.7));
    plane.setRotation(this.bank * 0.22).setDepth(k ? 25 : 12);
    plane.setAlpha(this.safe > 0 && this.phase === "fly" && Math.floor(this.clock * 14) % 2 ? 0.4 : 1);
    this.planeShadow.setPosition(plane.x + 30 + high * 34, plane.y + 42 + high * 44).setScale(plane.scaleX * 0.8, plane.scaleY * 0.8).setRotation(plane.rotation);
    if (this.run.hp <= 2 && this.phase === "fly" && Math.random() < dt * 14) this.smoke.emitParticleAt(plane.x, plane.y + 20);

    this.wingmen.forEach((w, i) => {
      const on = this.run.wings[i];
      w.pic.setVisible(on);
      w.shade.setVisible(on);
      if (!on) return;
      const e = 1 - Math.exp(-dt * 9);
      w.pic.x += (plane.x + w.dx - w.pic.x) * e;
      w.pic.y += (plane.y + 26 - w.pic.y) * e;
      w.shade.setPosition(w.pic.x + 24, w.pic.y + 34);
    });
  }

  moveLoot(dt) {
    for (const c of this.live.coin) {
      const [dx, dy] = [this.plane.x - c.x, this.plane.y - c.y];
      const far = Math.hypot(dx, dy) || 1;
      if (far < this.fly.magnet || this.phase === "won") { // coins jump to the plane when it's close
        c.vx = (dx / far) * 520;
        c.vy = (dy / far) * 520;
      } else {
        c.vx *= 1 - dt * 2;
        c.vy += (110 - c.vy) * dt * 2.5;
      }
      c.scaleX = 0.5 * Math.cos(this.clock * 7 + c.x * 0.02);
    }
    for (const d of this.live.drop) if ((d.x < 40 && d.vx < 0) || (d.x > W - 40 && d.vx > 0)) d.vx *= -1;
    for (const c of this.live.chute) {
      c.vx = Math.sin(this.clock * 1.6 + c.sway) * 26;
      const [dx, dy] = [this.plane.x - c.x, this.plane.y - c.y];
      const far = Math.hypot(dx, dy) || 1;
      const pull = this.fly.magnet - 130; // only once there's a bigger magnet
      c.vy = 95;
      if (pull && far < 70 + pull && this.phase === "fly") {
        c.vx = (dx / far) * 260;
        c.vy = (dy / far) * 260;
      }
      c.rotation = Math.sin(this.clock * 1.6 + c.sway) * 0.16;
    }
  }

  // ---- every frame ----

  update(_, ms) {
    const dt = Math.min(ms, 50) / 1000;
    this.clock += dt;
    if (this.clock > this.wordsUntil) {
      this.big.setVisible(false);
      this.small.setVisible(false);
    }
    if (this.phase === "fly" && (this.beatIn -= dt) <= 0) {
      const tune = !this.boss ? "march" : this.run.extra ? "hall" : "ride";
      audio.beat(this.step++, tune);
      // the Mountain King hurries up as the guns go
      this.beatIn += audio.STEP[tune] * (tune === "hall" ? 0.55 + 0.45 * (this.boss.guns.filter((g) => g.hp > 0).length / this.boss.guns.length) : 1);
    }
    this.moveWorld(dt);
    this.movePlane(dt);
    for (const e of [...this.enemies]) if (!e.gone) this.moveEnemy(e, dt);
    this.moveBoss(dt);
    this.moveLoot(dt);
    for (const key of Object.keys(this.live)) this.sweep(key, dt);
    if (this.phase === "fly") {
      this.safe = Math.max(0, this.safe - dt);
      if ((this.fireIn -= dt) <= 0) {
        this.fireIn = this.fly.fireEvery;
        if (this.loopLeft <= 0 && this.clock > 0.7) this.shoot();
      }
      this.launchWaves(dt);
      this.specials(dt);
      this.checkShots();
      if (this.phase === "fly") this.checkPlane();
    } else this.enemies = this.enemies.filter((e) => !e.gone);
    this.showNumbers();
  }
}
