import Phaser from "phaser";
import type { EnemyKind } from "../../game/config/enemies";
import { MAX_ROUND } from "../../game/config/rounds";
import { WORLD_HEIGHT, WORLD_WIDTH } from "../../game/config/world";

type HudSnapshot = {
  roundNumber: number;
  hp: number;
  maxHp: number;
  isShopOpen: boolean;
  isBossPhase: boolean;
  remainingSeconds: string;
  enemyCount: number;
  level: number;
  xp: number;
  nextLevelXp: number;
  money: number;
  weaponLabel: string;
};

export class HudSystem {
  private readonly scene: Phaser.Scene;

  private roundLabel!: Phaser.GameObjects.Text;
  private hpLabel!: Phaser.GameObjects.Text;
  private timerLabel!: Phaser.GameObjects.Text;
  private enemiesLabel!: Phaser.GameObjects.Text;
  private levelLabel!: Phaser.GameObjects.Text;
  private xpLabel!: Phaser.GameObjects.Text;
  private moneyLabel!: Phaser.GameObjects.Text;
  private weaponLabel!: Phaser.GameObjects.Text;
  private statusLabel!: Phaser.GameObjects.Text;
  private enemyHealthBars!: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  public initialize(): void {
    const baseStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      color: "#e7f0ff",
      fontSize: "18px",
      fontFamily: "Space Grotesk, sans-serif"
    };

    this.roundLabel = this.scene.add.text(14, 10, "Round: 1 / 25", baseStyle).setDepth(5);
    this.hpLabel = this.scene.add.text(14, 34, "HP: 25 / 25", baseStyle).setDepth(5);
    this.timerLabel = this.scene.add.text(14, 58, "Timer: 25.0s", baseStyle).setDepth(5);
    this.enemiesLabel = this.scene.add.text(14, 82, "Enemies: 0", baseStyle).setDepth(5);
    this.levelLabel = this.scene.add.text(14, 106, "Level: 1", baseStyle).setDepth(5);
    this.xpLabel = this.scene.add.text(14, 130, "XP: 0 / 45", baseStyle).setDepth(5);
    this.moneyLabel = this.scene.add.text(14, 154, "Money: 0", baseStyle).setDepth(5);
    this.weaponLabel = this.scene.add.text(14, 178, "Weapon: Basic (1/2/3)", baseStyle).setDepth(5);

    this.statusLabel = this.scene.add
      .text(WORLD_WIDTH / 2, WORLD_HEIGHT / 2 - 18, "", {
        color: "#ffe59a",
        fontSize: "42px",
        fontStyle: "700",
        fontFamily: "Space Grotesk, sans-serif"
      })
      .setOrigin(0.5)
      .setDepth(6)
      .setVisible(false);

    this.enemyHealthBars = this.scene.add.graphics().setDepth(7);
  }

  public update(snapshot: HudSnapshot): void {
    this.roundLabel.setText(`Round: ${snapshot.roundNumber} / ${MAX_ROUND}`);
    this.hpLabel.setText(`HP: ${snapshot.hp} / ${snapshot.maxHp}`);
    this.timerLabel.setText(
      snapshot.isShopOpen
        ? "Timer: Shop phase"
        : snapshot.isBossPhase
          ? "Timer: Boss phase"
          : `Timer: ${snapshot.remainingSeconds}s`
    );
    this.enemiesLabel.setText(`Enemies: ${snapshot.enemyCount}`);
    this.levelLabel.setText(`Level: ${snapshot.level}`);
    this.xpLabel.setText(`XP: ${snapshot.xp} / ${snapshot.nextLevelXp}`);
    this.moneyLabel.setText(`Money: ${snapshot.money}`);
    this.weaponLabel.setText(snapshot.weaponLabel);
  }

  public clearEnemyHealthBars(): void {
    this.enemyHealthBars.clear();
  }

  public drawEnemyHealthBars(enemies: Phaser.Physics.Arcade.Sprite[]): void {
    this.enemyHealthBars.clear();

    for (const enemy of enemies) {
      if (!enemy.active) {
        continue;
      }

      const hp = (enemy.getData("hp") as number) ?? 0;
      const maxHp = (enemy.getData("maxHp") as number) ?? 1;
      if (hp <= 0 || hp >= maxHp) {
        continue;
      }

      const ratio = Phaser.Math.Clamp(hp / maxHp, 0, 1);
      const isBoss = (enemy.getData("kind") as EnemyKind) === "boss";
      const barWidth = isBoss ? 74 : 28;
      const barHeight = isBoss ? 7 : 5;
      const offsetY = enemy.displayHeight * 0.6 + (isBoss ? 14 : 10);
      const x = enemy.x - barWidth / 2;
      const y = enemy.y - offsetY;

      this.enemyHealthBars.fillStyle(0x1d2635, 0.9);
      this.enemyHealthBars.fillRect(x, y, barWidth, barHeight);
      this.enemyHealthBars.lineStyle(1, 0x000000, 0.65);
      this.enemyHealthBars.strokeRect(x, y, barWidth, barHeight);

      this.enemyHealthBars.fillStyle(0x5df08f, 1);
      this.enemyHealthBars.fillRect(x + 1, y + 1, (barWidth - 2) * ratio, barHeight - 2);
    }
  }

  public showStatus(text: string, color: string): void {
    this.statusLabel.setText(text).setColor(color).setVisible(true).setAlpha(1);
  }

  public hideStatus(): void {
    this.statusLabel.setVisible(false);
  }
}
