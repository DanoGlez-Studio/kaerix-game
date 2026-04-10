import Phaser from "phaser";
import { WEAPONS, type WeaponId } from "../../game/config/weapons";
import type { PlayerState } from "../../game/types/player";

type EnemyKilledPayload = {
  xpReward: number;
};

export class CombatSystem {
  private readonly scene: Phaser.Scene;
  private readonly player: Phaser.Physics.Arcade.Sprite;
  private readonly enemies: Phaser.Physics.Arcade.Group;
  private readonly projectiles: Phaser.Physics.Arcade.Group;
  private readonly moneyDrops: Phaser.Physics.Arcade.Group;
  private readonly playerState: PlayerState;

  private onEnemyKilled!: (payload: EnemyKilledPayload) => void;
  private onPlayerDefeated!: () => void;

  constructor(
    scene: Phaser.Scene,
    player: Phaser.Physics.Arcade.Sprite,
    enemies: Phaser.Physics.Arcade.Group,
    projectiles: Phaser.Physics.Arcade.Group,
    moneyDrops: Phaser.Physics.Arcade.Group,
    playerState: PlayerState
  ) {
    this.scene = scene;
    this.player = player;
    this.enemies = enemies;
    this.projectiles = projectiles;
    this.moneyDrops = moneyDrops;
    this.playerState = playerState;
  }

  public configure(
    onEnemyKilled: (payload: EnemyKilledPayload) => void,
    onPlayerDefeated: () => void
  ): void {
    this.onEnemyKilled = onEnemyKilled;
    this.onPlayerDefeated = onPlayerDefeated;

    this.scene.physics.add.overlap(this.projectiles, this.enemies, (projectile, enemy) => {
      const bullet = projectile as Phaser.Physics.Arcade.Image;
      const foe = enemy as Phaser.Physics.Arcade.Sprite;

      if (!bullet.active || !foe.active) {
        return;
      }

      const damage = (bullet.getData("damage") as number) ?? WEAPONS.basic.damage;
      bullet.destroy();
      this.applyDamageToEnemy(foe, damage);
    });

    this.scene.physics.add.overlap(this.player, this.enemies, (_, enemy) => {
      this.applyContactDamage(enemy as Phaser.Physics.Arcade.Sprite);
    });

    this.scene.physics.add.overlap(this.player, this.moneyDrops, (_, money) => {
      const pickup = money as Phaser.Physics.Arcade.Image;
      if (!pickup.active) {
        return;
      }

      const value = (pickup.getData("value") as number) ?? 1;
      pickup.destroy();
      this.playerState.money += value;
    });
  }

  public updateAutoAttack(activeWeapon: WeaponId, damageMultiplier: number, now: number, nextShotMs: number): number {
    if (now < nextShotMs) {
      return nextShotMs;
    }

    const weapon = WEAPONS[activeWeapon];
    const nextShot = now + weapon.fireRateMs;
    const target = this.findNearestEnemy();

    if (!target) {
      return nextShot;
    }

    const bulletTexture = `bullet-${weapon.id}`;
    if (!this.scene.textures.exists(bulletTexture)) {
      const g = this.scene.add.graphics();
      g.fillStyle(weapon.color, 1);
      g.fillCircle(4, 4, 4);
      g.generateTexture(bulletTexture, 8, 8);
      g.destroy();
    }

    const projectile = this.projectiles.create(this.player.x, this.player.y, bulletTexture) as
      | Phaser.Physics.Arcade.Image
      | null;

    if (!projectile) {
      return nextShot;
    }

    const weaponDamage = Math.round(weapon.damage * damageMultiplier);
    projectile.setData("damage", weaponDamage);

    this.scene.physics.moveToObject(projectile, target, weapon.projectileSpeed);

    this.scene.time.delayedCall(900, () => {
      if (projectile.active) {
        projectile.destroy();
      }
    });

    return nextShot;
  }

  private findNearestEnemy(): Phaser.Physics.Arcade.Sprite | null {
    const enemyList = this.enemies.getChildren() as Phaser.Physics.Arcade.Sprite[];
    if (enemyList.length === 0) {
      return null;
    }

    let nearest: Phaser.Physics.Arcade.Sprite | null = null;
    let shortestDistance = Number.POSITIVE_INFINITY;

    for (const enemy of enemyList) {
      const distance = Phaser.Math.Distance.Between(this.player.x, this.player.y, enemy.x, enemy.y);
      if (distance < shortestDistance) {
        shortestDistance = distance;
        nearest = enemy;
      }
    }

    return nearest;
  }

  private applyDamageToEnemy(enemy: Phaser.Physics.Arcade.Sprite, damage: number): void {
    const currentHp = (enemy.getData("hp") as number) ?? 1;
    const nextHp = currentHp - damage;
    enemy.setData("hp", nextHp);

    this.scene.tweens.add({
      targets: enemy,
      alpha: 0.3,
      duration: 55,
      yoyo: true,
      repeat: 0
    });

    if (nextHp <= 0) {
      this.handleEnemyKilled(enemy);
    }
  }

  private handleEnemyKilled(enemy: Phaser.Physics.Arcade.Sprite): void {
    const money = (enemy.getData("money") as number) ?? 1;
    const xpReward = (enemy.getData("xpReward") as number) ?? 10;

    this.spawnMoney(enemy.x, enemy.y, money);
    enemy.destroy();

    this.onEnemyKilled({ xpReward });
  }

  private spawnMoney(x: number, y: number, value: number): void {
    const moneyTexture = "money-dot";
    if (!this.scene.textures.exists(moneyTexture)) {
      const g = this.scene.add.graphics();
      g.fillStyle(0x5df08f, 1);
      g.fillCircle(6, 6, 6);
      g.generateTexture(moneyTexture, 12, 12);
      g.destroy();
    }

    const money = this.moneyDrops.create(x, y, moneyTexture) as Phaser.Physics.Arcade.Image | null;
    if (!money) {
      return;
    }

    money.setDepth(4);
    money.setData("value", value);

    this.scene.tweens.add({
      targets: money,
      scale: { from: 0.8, to: 1.15 },
      duration: 420,
      yoyo: true,
      repeat: -1
    });

    this.scene.time.delayedCall(8_000, () => {
      if (money.active) {
        money.destroy();
      }
    });
  }

  private applyContactDamage(enemy: Phaser.Physics.Arcade.Sprite): void {
    if (!this.player.active || !enemy.active) {
      return;
    }

    const now = this.scene.time.now;
    const lastDamageAt = (this.player.getData("lastDamageAt") as number | undefined) ?? 0;

    if (now - lastDamageAt < 340) {
      return;
    }

    const damage = (enemy.getData("contactDamage") as number) ?? 7;

    this.player.setData("lastDamageAt", now);
    this.playerState.hp = Math.max(0, this.playerState.hp - damage);

    this.scene.tweens.add({
      targets: this.player,
      alpha: 0.35,
      duration: 70,
      yoyo: true,
      repeat: 1
    });

    if (this.playerState.hp <= 0) {
      this.onPlayerDefeated();
    }
  }
}
