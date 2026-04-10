import Phaser from "phaser";
import { ENEMIES, type EnemyKind } from "../../game/config/enemies";

export class EnemyFactory {
  private readonly scene: Phaser.Scene;
  private readonly enemies: Phaser.Physics.Arcade.Group;

  constructor(scene: Phaser.Scene, enemies: Phaser.Physics.Arcade.Group) {
    this.scene = scene;
    this.enemies = enemies;
  }

  public spawn(enemyKind: EnemyKind, spawn: Phaser.Math.Vector2): Phaser.Physics.Arcade.Sprite | null {
    const config = ENEMIES[enemyKind];
    const textureKey = `enemy-${enemyKind}`;

    if (!this.scene.textures.exists(textureKey)) {
      const g = this.scene.add.graphics();
      g.fillStyle(config.color, 1);
      g.fillCircle(config.radius, config.radius, config.radius);
      if (enemyKind === "armored") {
        g.fillStyle(0x111722, 0.85);
        g.fillRect(config.radius - 6, 2, 12, 7);
      }
      if (enemyKind === "boss") {
        g.lineStyle(3, 0xffffff, 0.6);
        g.strokeCircle(config.radius, config.radius, config.radius - 4);
      }
      g.generateTexture(textureKey, config.radius * 2, config.radius * 2);
      g.destroy();
    }

    const enemy = this.enemies.create(spawn.x, spawn.y, textureKey) as Phaser.Physics.Arcade.Sprite | null;
    if (!enemy) {
      return null;
    }

    enemy.setData("kind", enemyKind);
    enemy.setData("hp", config.hp);
    enemy.setData("maxHp", config.hp);
    enemy.setData("speed", config.speed);
    enemy.setData("contactDamage", config.contactDamage);
    enemy.setData("xpReward", config.xpReward);
    enemy.setData("money", config.money);

    return enemy;
  }
}
