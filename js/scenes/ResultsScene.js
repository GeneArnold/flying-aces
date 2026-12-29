// Fun Shed kit v1.5
// After a run: the score, how far you flew, where it landed on the board, and a dare's
// outcome. Scores stay on this phone. Under the numbers: a plane just unlocked, or how far off the
// next one is. Big buttons: PLAY AGAIN, HANGAR, TRASH TALK, HIGH SCORES, MISSIONS, MENU.
import * as audio from "../audio.js";
import * as store from "../storage.js";
import { shareRun, snapshot } from "../share.js";
import { listenForGestures } from "../gestures.js";
import { PLANES, MISSIONS, missionOf, startAt, startExtra } from "../rules.js";
import { arcade, W, backdrop, button, inside, setupCamera, text, sign } from "../ui.js";

const AGAIN = { x: W / 2 - 170, y: 598, w: 340, h: 80 };
const HANGAR = { x: W / 2 - 170, y: 696, w: 340, h: 60 };
const SHARE = { x: W / 2 - 170, y: 774, w: 340, h: 60 };
const BOARD = { x: W / 2 - 170, y: 852, w: 142, h: 54 };
const MAP = { x: W / 2 - 20, y: 852, w: 108, h: 54 };
const MENU = { x: W / 2 + 96, y: 852, w: 74, h: 54 };

export class ResultsScene extends Phaser.Scene {
  constructor() {
    super("Results");
  }

  create({ score, mission, extra, coins, pilots, bosses, rank, previousTop, challenge }) {
    setupCamera(this);
    backdrop(this);
    this.run = { score, pilots };
    this.mission = (mission - 1) % MISSIONS.length; // again from the mission it ended on
    this.extra = extra;
    const me = store.get("player");

    sign(this, W / 2, 200, 470, 300);
    arcade(this, W / 2, 92, "SHOT DOWN!", 38, { color: "#ffe066" });
    text(this, W / 2, 136, `${me.initials} · ${extra ? "last mission" : `mission ${mission}`} · ${missionOf({ mission: mission - 1, extra }).name}`, 22, { color: "#fff3c4", strokeThickness: 4 });
    const scoreText = arcade(this, W / 2, 214, "0", Math.min(58, Math.floor(430 / score.toLocaleString("en-US").length)), { strokeThickness: 10 });
    const countUp = Math.min(1200, 200 + score / 4);
    this.tweens.addCounter({
      from: 0, to: score, duration: countUp, ease: "Cubic.easeOut",
      onUpdate: (t) => scoreText.setText(Math.round(t.getValue()).toLocaleString()),
    });

    // The headline: a dare's outcome first, then a new high score, then the board.
    let headline;
    let colour = "#ffe066";
    let cheer = score > 0;
    if (challenge) {
      const won = score > challenge.score;
      headline = won ? `YOU BEAT ${challenge.initials}!` : `${challenge.initials} STILL RULES (${challenge.score.toLocaleString()})`;
      colour = won ? "#7CFC9A" : "#ff9e9e";
      cheer = won;
      store.set("challenge", null);
    } else if (score > previousTop && score > 0) {
      headline = "NEW HIGH SCORE!";
      colour = "#7CFC9A";
    } else if (rank) {
      headline = `#${rank} ON THIS PHONE`;
    } else {
      headline = `YOUR BEST ${previousTop.toLocaleString()}`;
      cheer = false;
    }
    const head = text(this, W / 2, 296, headline, 30, { color: colour, strokeThickness: 6 });
    if (colour === "#7CFC9A") this.tweens.add({ targets: head, scale: 1.1, duration: 450, yoyo: true, repeat: -1 });
    audio.play(cheer ? "cheer" : "groan");

    const box = this.add.graphics();
    box.fillStyle(0x000000, 0.35).fillRoundedRect(70, 380, W - 140, 160, 20);
    const rows = [["coin", 0.9, "Coins", coins], ["chute", 0.6, "Pilots fished out", pilots], ["duchess", 0.07, "Bosses beaten", bosses]];
    rows.forEach(([key, scale, words, count], i) => {
      const y = 412 + i * 48;
      this.add.image(112, y, key).setScale(scale).setRotation(key === "duchess" ? Math.PI : 0);
      text(this, 146, y, words, 25, { originX: 0, strokeThickness: 5 });
      text(this, W - 100, y, String(count), 30, { originX: 1, color: "#ffe066", strokeThickness: 5 });
    });

    const all = store.get("totals").pilots;
    const won = PLANES.filter((p) => p.pilots > all - pilots && p.pilots <= all).pop();
    const next = PLANES.find((p) => p.pilots > all);
    const words = won ? `NEW PLANE: ${won.name}!` : next ? `${next.pilots - all} more pilots unlock ${next.name}` : "";
    const line = text(this, W / 2, 567, words, won ? 26 : 19, { color: won ? "#7CFC9A" : "#ffffff", strokeThickness: 5 });
    if (won) this.tweens.add({ targets: line, scale: 1.06, duration: 450, yoyo: true, repeat: -1 });

    const buttons = [
      [AGAIN, 0x2a9d3a, "▶ PLAY AGAIN", 38],
      [HANGAR, 0xe07a1f, `HANGAR · ${store.wallet().toLocaleString("en-US")} COINS`, 25],
      [SHARE, 0xe63946, "📣 TRASH TALK", 30],
      [BOARD, 0x2a6f9d, "HIGH SCORES", 18],
      [MAP, 0x2a6f9d, "MISSIONS", 18],
      [MENU, 0x7d5a3c, "MENU", 19],
    ];
    this.buttonsShown = buttons.map(([r, c, words, size]) => button(this, r, c, words, size));
    this.shareText = this.buttonsShown[2].label;

    // The share picture is this screen, taken once the score has finished counting up.
    this.time.delayedCall(countUp + 150, () => snapshot(this.game).then((png) => (this.picture = png)));

    listenForGestures(this, {
      lockMs: 900,
      onTap: (x, y) => {
        if (inside(x, y, AGAIN)) this.again();
        else if (inside(x, y, HANGAR)) this.scene.start("Hangar");
        else if (inside(x, y, SHARE)) this.share();
        else if (inside(x, y, BOARD)) this.scene.start("Board");
        else if (inside(x, y, MAP)) this.scene.start("Missions");
        else if (inside(x, y, MENU)) this.scene.start("Title");
      },
      onSwipe: (dir) => dir === "up" && this.again(),
    });
  }

  again() {
    audio.play("engine");
    this.scene.start("Day", this.extra ? startExtra() : startAt(this.mission));
  }

  async share() {
    audio.play("pop");
    const outcome = await shareRun({ ...this.run, picture: this.picture || null });
    if (outcome !== "cancelled") this.shareText.setText("📣 SENT! AGAIN?");
  }
}
