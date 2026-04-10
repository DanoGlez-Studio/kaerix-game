import Phaser from "phaser";
import type { PlayerState } from "../../game/types/player";
import { getNextLevelXp, grantXpWithLevelUps } from "./progression";
import { HudSystem } from "./HudSystem";

export class LevelSystem {
  private readonly scene: Phaser.Scene;
  private readonly player: Phaser.Physics.Arcade.Sprite;
  private readonly hud: HudSystem;
  private readonly playerState: PlayerState;
  private readonly isShopOpen: () => boolean;

  constructor(
    scene: Phaser.Scene,
    player: Phaser.Physics.Arcade.Sprite,
    hud: HudSystem,
    playerState: PlayerState,
    isShopOpen: () => boolean
  ) {
    this.scene = scene;
    this.player = player;
    this.hud = hud;
    this.playerState = playerState;
    this.isShopOpen = isShopOpen;
  }

  public initialize(): void {
    this.playerState.nextLevelXp = getNextLevelXp(this.playerState.level);
  }

  public grantXp(amount: number): void {
    grantXpWithLevelUps(this.playerState, amount, (newLevel) => {
      this.player.setData("lastDamageAt", 0);
      this.hud.showStatus(`Level ${newLevel}`, "#88f8c2");

      this.scene.time.delayedCall(700, () => {
        if (this.player.active && !this.isShopOpen()) {
          this.hud.hideStatus();
        }
      });
    });
  }
}
