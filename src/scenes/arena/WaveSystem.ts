import Phaser from "phaser";
import { ENEMIES, pickEnemyKindForRound, type EnemyKind } from "../../game/config/enemies";
import {
  MAX_ROUND,
  SPAWN_WARNING_MS,
  getRoundDurationMs,
  getSpawnBurstCount,
  getSpawnIntervalMs
} from "../../game/config/rounds";
import { WORLD_HEIGHT, WORLD_WIDTH } from "../../game/config/world";

type UpdateResult = {
  shouldOpenShop: boolean;
};

export class WaveSystem {
  private readonly scene: Phaser.Scene;

  private roundNumber = 1;
  private roundDurationMs = 25_000;
  private roundStartMs = 0;
  private isBossPhase = false;
  private isRoundTransition = false;
  private nextSpawnMs = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  public initialize(now: number): void {
    this.roundNumber = 1;
    this.roundStartMs = now;
    this.roundDurationMs = getRoundDurationMs(this.roundNumber);
    this.nextSpawnMs = now + 300;
    this.isBossPhase = false;
    this.isRoundTransition = false;
  }

  public update(
    player: Phaser.Physics.Arcade.Sprite,
    enemies: Phaser.Physics.Arcade.Group,
    isShopOpen: boolean,
    spawnEnemy: (enemyKind: EnemyKind, spawn: Phaser.Math.Vector2) => Phaser.Physics.Arcade.Sprite | null
  ): UpdateResult {
    if (!this.isBossPhase && !this.isRoundTransition && !isShopOpen) {
      const elapsed = this.scene.time.now - this.roundStartMs;
      if (elapsed >= this.roundDurationMs) {
        return { shouldOpenShop: true };
      }
    }

    this.updateEnemySpawning(player, isShopOpen, spawnEnemy);
    this.updateEnemyMovement(player, enemies);

    return { shouldOpenShop: false };
  }

  public startShopTransition(): void {
    this.isRoundTransition = true;
  }

  public beginNextRound(): "victory" | "boss" | "normal" {
    this.roundNumber += 1;

    if (this.roundNumber > MAX_ROUND) {
      return "victory";
    }

    this.isRoundTransition = true;

    if (this.roundNumber === MAX_ROUND) {
      this.isBossPhase = true;
      return "boss";
    }

    return "normal";
  }

  public finalizeRoundTransition(now: number): void {
    this.roundStartMs = now;
    this.roundDurationMs = getRoundDurationMs(this.roundNumber);
    this.nextSpawnMs = now + 260;
    this.isRoundTransition = false;
  }

  public completeBossIntro(): void {
    this.isRoundTransition = false;
  }

  public reset(now: number): void {
    this.initialize(now);
  }

  public getRoundNumber(): number {
    return this.roundNumber;
  }

  public getRoundDurationMs(): number {
    return this.roundDurationMs;
  }

  public getRoundStartMs(): number {
    return this.roundStartMs;
  }

  public isBossActive(): boolean {
    return this.isBossPhase;
  }

  private updateEnemySpawning(
    player: Phaser.Physics.Arcade.Sprite,
    isShopOpen: boolean,
    spawnEnemy: (enemyKind: EnemyKind, spawn: Phaser.Math.Vector2) => Phaser.Physics.Arcade.Sprite | null
  ): void {
    if (this.scene.time.now < this.nextSpawnMs || this.isRoundTransition || this.isBossPhase || isShopOpen) {
      return;
    }

    const elapsedRatio = Phaser.Math.Clamp(
      (this.scene.time.now - this.roundStartMs) / this.roundDurationMs,
      0,
      1
    );
    const remainingRatio = 1 - elapsedRatio;
    const spawnEveryMs = getSpawnIntervalMs(this.roundNumber, elapsedRatio);
    const spawnBurst = getSpawnBurstCount(this.roundNumber, remainingRatio);
    this.nextSpawnMs = this.scene.time.now + spawnEveryMs;

    for (let i = 0; i < spawnBurst; i += 1) {
      const spawnPoint = this.randomSpawnPointInsideArena();
      const enemyKind = pickEnemyKindForRound(this.roundNumber);
      this.showSpawnWarning(player, spawnPoint, enemyKind, spawnEnemy);
    }
  }

  private showSpawnWarning(
    player: Phaser.Physics.Arcade.Sprite,
    spawnPoint: Phaser.Math.Vector2,
    enemyKind: EnemyKind,
    spawnEnemy: (enemyKind: EnemyKind, spawn: Phaser.Math.Vector2) => Phaser.Physics.Arcade.Sprite | null
  ): void {
    const marker = this.scene.add
      .text(spawnPoint.x, spawnPoint.y, "X", {
        color: "#ff7d73",
        fontSize: "30px",
        fontStyle: "700",
        fontFamily: "Space Grotesk, sans-serif"
      })
      .setOrigin(0.5)
      .setDepth(5);

    this.scene.tweens.add({
      targets: marker,
      alpha: 0.2,
      duration: 170,
      yoyo: true,
      repeat: 2
    });

    this.scene.time.delayedCall(SPAWN_WARNING_MS, () => {
      marker.destroy();

      if (!player.active) {
        return;
      }

      const enemy = spawnEnemy(enemyKind, spawnPoint);
      if (!enemy) {
        return;
      }

      const speed = (enemy.getData("speed") as number) ?? 90;
      this.scene.physics.moveToObject(enemy, player, speed);
    });
  }

  private updateEnemyMovement(player: Phaser.Physics.Arcade.Sprite, enemies: Phaser.Physics.Arcade.Group): void {
    const enemyList = enemies.getChildren() as Phaser.Physics.Arcade.Sprite[];

    for (const enemy of enemyList) {
      if (!enemy.active) {
        continue;
      }

      const speed = (enemy.getData("speed") as number) ?? 80;
      this.scene.physics.moveToObject(enemy, player, speed);

      if (
        enemy.x < -90 ||
        enemy.x > WORLD_WIDTH + 90 ||
        enemy.y < -90 ||
        enemy.y > WORLD_HEIGHT + 90
      ) {
        enemy.destroy();
      }
    }
  }

  private randomSpawnPointInsideArena(): Phaser.Math.Vector2 {
    const margin = 32;
    const side = Phaser.Math.Between(0, 3);

    switch (side) {
      case 0:
        return new Phaser.Math.Vector2(Phaser.Math.Between(margin, WORLD_WIDTH - margin), margin);
      case 1:
        return new Phaser.Math.Vector2(
          WORLD_WIDTH - margin,
          Phaser.Math.Between(margin, WORLD_HEIGHT - margin)
        );
      case 2:
        return new Phaser.Math.Vector2(
          Phaser.Math.Between(margin, WORLD_WIDTH - margin),
          WORLD_HEIGHT - margin
        );
      default:
        return new Phaser.Math.Vector2(margin, Phaser.Math.Between(margin, WORLD_HEIGHT - margin));
    }
  }

  public getBossSpeed(): number {
    return ENEMIES.boss.speed;
  }
}
