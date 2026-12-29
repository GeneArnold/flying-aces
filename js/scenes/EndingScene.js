// The real ending: everyone flies by while the credits roll, then the prizes. A tap skips the credits.
import * as audio from "../audio.js";
import { listenForGestures } from "../gestures.js";
import { BOSSES, GOLD } from "../rules.js";
import { shareRun, snapshot } from "../share.js";
import * as store from "../storage.js";
import { H, W, arcade, button, enemyPic, inside, setupCamera, sign, text } from "../ui.js";

const SHARE = { x: W / 2 - 170, y: 760, w: 340, h: 64 };
const MENU = { x: W / 2 - 170, y: 842, w: 340, h: 64 };
const SPEED = 62; // how fast the credits roll

export class EndingScene extends Phaser.Scene {
  constructor() {
    super("Ending");
  }

  create({ score = 0, pilots = 0 } = {}) {
    setupCamera(this);
    this.result = { score, pilots };
    this.step = 0;
    this.beatIn = 0.3;
    this.over = false;
    this.sea = this.add.tileSprite(W / 2, H / 2, W, H, "sea-sunset").setTileScale(0.5);
    this.add.rectangle(0, 0, W, H, 0x10203a, 0.35).setOrigin(0);
    this.parade = this.add.container(0, 0);
    this.roll = this.add.container(0, H + 40);

    let y = 0;
    const put = (thing, gap) => { this.roll.add(thing); y += gap; };
    const head = (words, size = 26) => put(arcade(this, W / 2, y, words, size, { color: "#ffe066", fit: 480 }), 60);
    const say = (words, gap = 40) => put(text(this, W / 2, y, words, 24, { strokeThickness: 5 }), gap);
    head("YOU DID IT!", 42);
    say("The sky is quiet again.", 38);
    say("Mother is taking everybody home.", 38);
    say("Nobody is getting dessert.", 110);
    head("THE SOURPUSS SQUADRON");
    for (const [key, b] of Object.entries(BOSSES)) {
      const tall = b.size[1] > b.size[0];
      put(enemyPic(this, W / 2, y + (tall ? 62 : 30), key, 250, tall ? 170 : 120), tall ? 172 : 108);
      say(b.name, 70);
    }
    y += 20;
    head("YOUR HANGAR");
    for (const p of store.planes().filter((p) => p !== GOLD)) {
      put(this.add.image(W / 2, y + 20, p.key).setScale(0.7), 92);
      say(p.name, 64);
    }
    y += 20;
    head("ALSO STARRING");
    say("Your thumb");
    say(`${store.get("totals").pilots.toLocaleString("en-US")} soggy pilots`);
    say("The penguins (neutral)", 100);
    say("No pilots were hurt", 34);
    say("in the making of this war.", 34);
    say("A few were sent to bed early.", 110);
    head("A FUN SHED GAME", 24);
    y += 60;
    head("THANK YOU FOR FLYING", 22);
    this.length = y + 40;

    listenForGestures(this, {
      lockMs: 2500,
      onTap: (x, y2) => {
        if (!this.over) this.prizes();
        else if (this.time.now < this.readyAt) return;
        else if (inside(x, y2, SHARE)) this.share();
        else if (inside(x, y2, MENU)) this.scene.start("Title");
      },
    });
  }

  // The gold plane and the crown.
  prizes() {
    this.over = true;
    this.readyAt = this.time.now + 900;
    this.roll.setVisible(false);
    const me = store.get("player").initials;
    sign(this, W / 2, 150, 490, 190);
    arcade(this, W / 2, 112, "THE END", 50, { color: "#ffe066" });
    text(this, W / 2, 190, "You beat the whole game!", 28);
    const plane = this.add.image(W / 2, 400, GOLD.key).setScale(0);
    this.tweens.add({ targets: plane, scale: 1.5, duration: 700, ease: "Back.easeOut" });
    this.tweens.add({ targets: plane, y: 386, duration: 1200, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    text(this, W / 2, 530, `YOU WON ${GOLD.name}!`, 30, { color: "#ffe066" });
    text(this, W / 2, 566, "It's in your hangar, with everything on it.", 20, { strokeThickness: 4 });
    this.add.image(W / 2 - 74, 646, "crown").setScale(0.9);
    arcade(this, W / 2 + 26, 650, me, 40, { color: "#ffd700" });
    text(this, W / 2, 706, "Your initials wear the crown now.", 20, { strokeThickness: 4 });
    button(this, MENU, 0x7d5a3c, "MENU", 28);
    this.shareText = button(this, SHARE, 0xe63946, "📣 TRASH TALK", 30).label;
    audio.play("fanfare");
    this.time.delayedCall(1300, () => snapshot(this.game).then((png) => (this.picture = png)));
  }

  async share() {
    audio.play("pop");
    const outcome = await shareRun({ ...this.result, picture: this.picture || null });
    if (outcome !== "cancelled") this.shareText.setText("📣 SENT! AGAIN?");
  }

  update(_, ms) {
    const dt = Math.min(ms, 50) / 1000;
    this.sea.tilePositionY -= 90 * dt;
    if ((this.beatIn -= dt) <= 0) {
      audio.beat(this.step++, "parade");
      this.beatIn += audio.STEP.parade;
    }
    if (this.over) return;
    // a tap-to-skip nobody needs to be told about; it also ends by itself
    this.roll.y -= SPEED * dt;
    if (this.roll.y < -this.length) this.prizes();
    if (Math.random() < dt * 0.9) { // the whole squadron floats home by parachute
      const c = this.add.image(Phaser.Math.Between(20, W - 20), -40, "chute").setScale(0.5).setAlpha(0.8);
      this.parade.add(c);
      this.tweens.add({ targets: c, y: H + 50, x: c.x + Phaser.Math.Between(-60, 60), duration: 9000, onComplete: () => c.destroy() });
    }
  }
}
