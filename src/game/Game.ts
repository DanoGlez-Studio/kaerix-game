import Phaser from "phaser";
import { ArenaScene } from "../scenes/ArenaScene";

export const createGame = (parent: HTMLElement): Phaser.Game => {
  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    width: 960,
    height: 540,
    parent,
    backgroundColor: "#0a0f17",
    physics: {
      default: "arcade",
      arcade: {
        debug: false
      }
    },
    scene: [ArenaScene],
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH
    }
  };

  return new Phaser.Game(config);
};
