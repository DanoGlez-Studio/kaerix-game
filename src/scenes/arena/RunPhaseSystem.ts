import Phaser from "phaser";
import type { PlayerState } from "../../game/types/player";
import { WORLD_WIDTH } from "../../game/config/world";
import { EnemyFactory } from "./EnemyFactory";
import { HudSystem } from "./HudSystem";
import { ShopSystem } from "./ShopSystem";
import { WaveSystem } from "./WaveSystem";

export class RunPhaseSystem {
  private readonly scene: Phaser.Scene;
  private readonly player: Phaser.Physics.Arcade.Sprite;
  private readonly enemies: Phaser.Physics.Arcade.Group;
  private readonly projectiles: Phaser.Physics.Arcade.Group;
  private readonly moneyDrops: Phaser.Physics.Arcade.Group;
  private readonly enemyFactory: EnemyFactory;
  private readonly hud: HudSystem;
  private readonly shopSystem: ShopSystem;
  private readonly waveSystem: WaveSystem;

  constructor(
    scene: Phaser.Scene,
    player: Phaser.Physics.Arcade.Sprite,
    enemies: Phaser.Physics.Arcade.Group,
    projectiles: Phaser.Physics.Arcade.Group,
    moneyDrops: Phaser.Physics.Arcade.Group,
    enemyFactory: EnemyFactory,
    hud: HudSystem,
    shopSystem: ShopSystem,
    waveSystem: WaveSystem
  ) {
    this.scene = scene;
    this.player = player;
    this.enemies = enemies;
    this.projectiles = projectiles;
    this.moneyDrops = moneyDrops;
    this.enemyFactory = enemyFactory;
    this.hud = hud;
    this.shopSystem = shopSystem;
    this.waveSystem = waveSystem;
  }

  public openShopPhase(playerState: PlayerState): void {
    this.waveSystem.startShopTransition();
    this.enemies.clear(true, true);
    this.moneyDrops.clear(true, true);
    this.projectiles.clear(true, true);
    this.hud.clearEnemyHealthBars();

    this.player.setVelocity(0, 0);
    playerState.hp = playerState.maxHp;
    this.player.setData("lastDamageAt", 0);

    this.shopSystem.open(playerState);
  }

  public startNextRound(onVictory: () => void): void {
    const nextState = this.waveSystem.beginNextRound();

    if (nextState === "victory") {
      onVictory();
      return;
    }

    if (nextState === "boss") {
      this.startBossPhase();
      return;
    }

    this.hud.showStatus(`Round ${this.waveSystem.getRoundNumber()}`, "#9df7ff");
    this.scene.time.delayedCall(1_150, () => {
      this.hud.hideStatus();
      this.waveSystem.finalizeRoundTransition(this.scene.time.now);
    });
  }

  private startBossPhase(): void {
    this.hud.showStatus("Final Boss", "#ff9fcf");

    this.scene.time.delayedCall(1_250, () => {
      this.hud.hideStatus();
      this.waveSystem.completeBossIntro();

      const boss = this.enemyFactory.spawn("boss", new Phaser.Math.Vector2(WORLD_WIDTH / 2, 64));
      if (!boss) {
        return;
      }

      this.scene.physics.moveToObject(boss, this.player, this.waveSystem.getBossSpeed());
    });
  }
}
