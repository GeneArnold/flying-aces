// Draws the pictures, then opens the game.
import * as store from "../storage.js";
import { readChallenge } from "../share.js";
import { makeTextures } from "../textures.js";

export class BootScene extends Phaser.Scene {
  constructor() {
    super("Boot");
  }

  async create() {
    // the arcade lettering has to be there before any words are drawn; without it, plain letters do
    await Promise.race([document.fonts.load('20px "Press Start 2P"').catch(() => {}), new Promise((r) => setTimeout(r, 3000))]);
    makeTextures(this);
    readChallenge();
    this.scene.start(store.get("player") ? "Title" : "Name");
  }
}
