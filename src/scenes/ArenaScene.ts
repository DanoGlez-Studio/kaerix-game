import Phaser from "phaser";
import { ENEMIES, pickEnemyKindForRound, type EnemyKind } from "../game/config/enemies";
import {
  MAX_ROUND,
  SPAWN_WARNING_MS,
  getRoundDurationMs,
  getSpawnBurstCount,
  getSpawnIntervalMs
} from "../game/config/rounds";
import { WEAPONS, type WeaponId } from "../game/config/weapons";
import { WORLD_HEIGHT, WORLD_WIDTH } from "../game/config/world";
import type { PlayerState } from "../game/types/player";

export class ArenaScene extends Phaser.Scene {
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: {
    up: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
  };
  private weaponKeys!: {
    one: Phaser.Input.Keyboard.Key;
    two: Phaser.Input.Keyboard.Key;
    three: Phaser.Input.Keyboard.Key;
  };

  private player!: Phaser.Physics.Arcade.Sprite;
  private enemies!: Phaser.Physics.Arcade.Group;
  private projectiles!: Phaser.Physics.Arcade.Group;
  private moneyDrops!: Phaser.Physics.Arcade.Group;

  private playerState: PlayerState = {
    hp: 25,
    maxHp: 25,
    speed: 220,
    level: 1,
    xp: 0,
    nextLevelXp: 45,
    damageMultiplier: 1,
    money: 0
  };

  private activeWeapon: WeaponId = "basic";
  private roundNumber = 1;
  private roundDurationMs = 25_000;
  private roundStartMs = 0;
  private isBossPhase = false;
  private isRoundTransition = false;

  private nextSpawnMs = 0;
  private nextShotMs = 0;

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

  constructor() {
    super("ArenaScene");
  }

  create(): void {
    this.drawBackground();
    this.createPlayer();
    this.createGroups();
    this.createInput();
    this.createHud();
    this.configureCollisions();

    this.roundStartMs = this.time.now;
    this.roundDurationMs = getRoundDurationMs(this.roundNumber);
    this.playerState.nextLevelXp = this.getNextLevelXp(this.playerState.level);
    this.nextSpawnMs = this.time.now + 300;
    this.nextShotMs = this.time.now + 250;
  }

  update(): void {
    if (!this.player.active) {
      this.enemyHealthBars.clear();
      return;
    }

    this.handlePlayerMovement();
    this.handleWeaponSwitch();
    this.handleEnemySpawning();
    this.handlePlayerAutoAttack();
    this.handleRoundFlow();
    this.drawEnemyHealthBars();
    this.refreshHud();
  }

  private drawBackground(): void {
    this.cameras.main.setBackgroundColor("#0a1019");

    const graphics = this.add.graphics();
    graphics.fillStyle(0x101a2a, 1);
    graphics.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    graphics.lineStyle(1, 0x27405c, 0.35);

    const spacing = 32;
    for (let x = 0; x <= WORLD_WIDTH; x += spacing) {
      graphics.lineBetween(x, 0, x, WORLD_HEIGHT);
    }

    for (let y = 0; y <= WORLD_HEIGHT; y += spacing) {
      graphics.lineBetween(0, y, WORLD_WIDTH, y);
    }
  }

  private createPlayer(): void {
    const textureKey = "player-circle";

    if (!this.textures.exists(textureKey)) {
      const g = this.add.graphics();
      g.fillStyle(0x5dd4ff, 1);
      g.fillCircle(16, 16, 16);
      g.generateTexture(textureKey, 32, 32);
      g.destroy();
    }

    this.player = this.physics.add.sprite(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, textureKey);
    this.player.setCollideWorldBounds(true);
  }

  private createGroups(): void {
    this.enemies = this.physics.add.group({
      classType: Phaser.Physics.Arcade.Sprite,
      maxSize: 250
    });

    this.projectiles = this.physics.add.group({
      classType: Phaser.Physics.Arcade.Image,
      maxSize: 350,
      runChildUpdate: true
    });

    this.moneyDrops = this.physics.add.group({
      classType: Phaser.Physics.Arcade.Image,
      maxSize: 350
    });
  }

  private createInput(): void {
    this.cursors = this.input.keyboard?.createCursorKeys() as Phaser.Types.Input.Keyboard.CursorKeys;

    const keyboard = this.input.keyboard;
    if (!keyboard) {
      throw new Error("Keyboard input is not available.");
    }

    this.wasd = keyboard.addKeys({
      up: Phaser.Input.Keyboard.KeyCodes.W,
      left: Phaser.Input.Keyboard.KeyCodes.A,
      down: Phaser.Input.Keyboard.KeyCodes.S,
      right: Phaser.Input.Keyboard.KeyCodes.D
    }) as {
      up: Phaser.Input.Keyboard.Key;
      left: Phaser.Input.Keyboard.Key;
      down: Phaser.Input.Keyboard.Key;
      right: Phaser.Input.Keyboard.Key;
    };

    this.weaponKeys = keyboard.addKeys({
      one: Phaser.Input.Keyboard.KeyCodes.ONE,
      two: Phaser.Input.Keyboard.KeyCodes.TWO,
      three: Phaser.Input.Keyboard.KeyCodes.THREE
    }) as {
      one: Phaser.Input.Keyboard.Key;
      two: Phaser.Input.Keyboard.Key;
      three: Phaser.Input.Keyboard.Key;
    };
  }

  private createHud(): void {
    const baseStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      color: "#e7f0ff",
      fontSize: "18px",
      fontFamily: "Space Grotesk, sans-serif"
    };

    this.roundLabel = this.add.text(14, 10, "Round: 1 / 25", baseStyle).setDepth(5);
    this.hpLabel = this.add.text(14, 34, "HP: 25 / 25", baseStyle).setDepth(5);
    this.timerLabel = this.add.text(14, 58, "Timer: 25.0s", baseStyle).setDepth(5);
    this.enemiesLabel = this.add.text(14, 82, "Enemies: 0", baseStyle).setDepth(5);
    this.levelLabel = this.add.text(14, 106, "Level: 1", baseStyle).setDepth(5);
    this.xpLabel = this.add.text(14, 130, "XP: 0 / 45", baseStyle).setDepth(5);
    this.moneyLabel = this.add.text(14, 154, "Money: 0", baseStyle).setDepth(5);
    this.weaponLabel = this.add.text(14, 178, "Weapon: Basic (1/2/3)", baseStyle).setDepth(5);

    this.statusLabel = this.add
      .text(WORLD_WIDTH / 2, WORLD_HEIGHT / 2 - 18, "", {
        color: "#ffe59a",
        fontSize: "42px",
        fontStyle: "700",
        fontFamily: "Space Grotesk, sans-serif"
      })
      .setOrigin(0.5)
      .setDepth(6)
      .setVisible(false);

    this.enemyHealthBars = this.add.graphics().setDepth(7);
  }

  private configureCollisions(): void {
    this.physics.add.overlap(this.projectiles, this.enemies, (projectile, enemy) => {
      const bullet = projectile as Phaser.Physics.Arcade.Image;
      const foe = enemy as Phaser.Physics.Arcade.Sprite;

      if (!bullet.active || !foe.active) {
        return;
      }

      const damage = (bullet.getData("damage") as number) ?? WEAPONS.basic.damage;
      bullet.destroy();
      this.applyDamageToEnemy(foe, damage);
    });

    this.physics.add.overlap(this.player, this.enemies, (_, enemy) => {
      const foe = enemy as Phaser.Physics.Arcade.Sprite;
      this.applyContactDamage(foe);
    });

    this.physics.add.overlap(this.player, this.moneyDrops, (_, money) => {
      const pickup = money as Phaser.Physics.Arcade.Image;

      if (!pickup.active) {
        return;
      }

      const value = (pickup.getData("value") as number) ?? 1;
      pickup.destroy();
      this.playerState.money += value;
    });
  }

  private drawEnemyHealthBars(): void {
    this.enemyHealthBars.clear();

    const enemies = this.enemies.getChildren() as Phaser.Physics.Arcade.Sprite[];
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

  private handleWeaponSwitch(): void {
    if (Phaser.Input.Keyboard.JustDown(this.weaponKeys.one)) {
      this.activeWeapon = "basic";
    }
    if (Phaser.Input.Keyboard.JustDown(this.weaponKeys.two)) {
      this.activeWeapon = "rapid";
    }
    if (Phaser.Input.Keyboard.JustDown(this.weaponKeys.three)) {
      this.activeWeapon = "heavy";
    }
  }

  private handlePlayerMovement(): void {
    let velocityX = 0;
    let velocityY = 0;

    if (this.cursors.left.isDown || this.wasd.left.isDown) {
      velocityX -= 1;
    }
    if (this.cursors.right.isDown || this.wasd.right.isDown) {
      velocityX += 1;
    }
    if (this.cursors.up.isDown || this.wasd.up.isDown) {
      velocityY -= 1;
    }
    if (this.cursors.down.isDown || this.wasd.down.isDown) {
      velocityY += 1;
    }

    const movement = new Phaser.Math.Vector2(velocityX, velocityY);
    if (movement.lengthSq() > 0) {
      movement.normalize().scale(this.playerState.speed);
    }

    this.player.setVelocity(movement.x, movement.y);
  }

  private handleEnemySpawning(): void {
    if (this.time.now < this.nextSpawnMs || this.isRoundTransition || this.isBossPhase) {
      return;
    }

    const elapsedRatio = Phaser.Math.Clamp((this.time.now - this.roundStartMs) / this.roundDurationMs, 0, 1);
    const remainingRatio = 1 - elapsedRatio;
    const spawnEveryMs = getSpawnIntervalMs(this.roundNumber, elapsedRatio);
    const spawnBurst = getSpawnBurstCount(this.roundNumber, remainingRatio);
    this.nextSpawnMs = this.time.now + spawnEveryMs;

    for (let i = 0; i < spawnBurst; i += 1) {
      const spawnPoint = this.randomSpawnPointInsideArena();
      const enemyKind = pickEnemyKindForRound(this.roundNumber);
      this.showSpawnWarning(spawnPoint, enemyKind);
    }
  }

  private showSpawnWarning(spawnPoint: Phaser.Math.Vector2, enemyKind: EnemyKind): void {
    const marker = this.add
      .text(spawnPoint.x, spawnPoint.y, "X", {
        color: "#ff7d73",
        fontSize: "30px",
        fontStyle: "700",
        fontFamily: "Space Grotesk, sans-serif"
      })
      .setOrigin(0.5)
      .setDepth(5);

    this.tweens.add({
      targets: marker,
      alpha: 0.2,
      duration: 170,
      yoyo: true,
      repeat: 2
    });

    this.time.delayedCall(SPAWN_WARNING_MS, () => {
      marker.destroy();

      if (!this.player.active) {
        return;
      }

      const enemy = this.spawnEnemy(enemyKind, spawnPoint);
      if (!enemy) {
        return;
      }

      const speed = (enemy.getData("speed") as number) ?? 90;
      this.physics.moveToObject(enemy, this.player, speed);
    });
  }

  private spawnEnemy(enemyKind: EnemyKind, spawn: Phaser.Math.Vector2): Phaser.Physics.Arcade.Sprite | null {
    const config = ENEMIES[enemyKind];
    const textureKey = `enemy-${enemyKind}`;

    if (!this.textures.exists(textureKey)) {
      const g = this.add.graphics();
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
    enemy.setCollideWorldBounds(false);

    return enemy;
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

  private handlePlayerAutoAttack(): void {
    if (this.time.now < this.nextShotMs) {
      return;
    }

    const weapon = WEAPONS[this.activeWeapon];
    this.nextShotMs = this.time.now + weapon.fireRateMs;

    const target = this.findNearestEnemy();
    if (!target) {
      return;
    }

    const bulletTexture = `bullet-${weapon.id}`;
    if (!this.textures.exists(bulletTexture)) {
      const g = this.add.graphics();
      g.fillStyle(weapon.color, 1);
      g.fillCircle(4, 4, 4);
      g.generateTexture(bulletTexture, 8, 8);
      g.destroy();
    }

    const projectile = this.projectiles.create(this.player.x, this.player.y, bulletTexture) as
      | Phaser.Physics.Arcade.Image
      | null;

    if (!projectile) {
      return;
    }

    const weaponDamage = Math.round(weapon.damage * this.playerState.damageMultiplier);
    projectile.setData("damage", weaponDamage);

    this.physics.moveToObject(projectile, target, weapon.projectileSpeed);

    this.time.delayedCall(900, () => {
      if (projectile.active) {
        projectile.destroy();
      }
    });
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

    this.tweens.add({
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
    this.grantXp(xpReward);

    if (this.isBossPhase && this.enemies.countActive(true) === 0) {
      this.endRun("Victory");
    }
  }

  private grantXp(amount: number): void {
    this.playerState.xp += amount;

    while (this.playerState.xp >= this.playerState.nextLevelXp) {
      this.playerState.xp -= this.playerState.nextLevelXp;
      this.levelUpPlayer();
      this.playerState.nextLevelXp = this.getNextLevelXp(this.playerState.level);
    }
  }

  private levelUpPlayer(): void {
    this.playerState.level += 1;
    this.playerState.maxHp += 3;
    this.playerState.hp = this.playerState.maxHp;
    this.playerState.speed += 4;
    this.playerState.damageMultiplier += 0.08;
    this.player.setData("lastDamageAt", 0);

    this.statusLabel
      .setText(`Level ${this.playerState.level}`)
      .setColor("#88f8c2")
      .setVisible(true)
      .setAlpha(1);

    this.time.delayedCall(700, () => {
      if (this.player.active) {
        this.statusLabel.setVisible(false);
      }
    });
  }

  private getNextLevelXp(level: number): number {
    return Math.round(40 + level * 18 + level * level * 2.5);
  }

  private spawnMoney(x: number, y: number, value: number): void {
    const moneyTexture = "money-dot";
    if (!this.textures.exists(moneyTexture)) {
      const g = this.add.graphics();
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

    this.tweens.add({
      targets: money,
      scale: { from: 0.8, to: 1.15 },
      duration: 420,
      yoyo: true,
      repeat: -1
    });

    this.time.delayedCall(8_000, () => {
      if (money.active) {
        money.destroy();
      }
    });
  }

  private applyContactDamage(enemy: Phaser.Physics.Arcade.Sprite): void {
    if (!this.player.active || !enemy.active) {
      return;
    }

    const now = this.time.now;
    const lastDamageAt = (this.player.getData("lastDamageAt") as number | undefined) ?? 0;

    if (now - lastDamageAt < 340) {
      return;
    }

    const damage = (enemy.getData("contactDamage") as number) ?? 7;

    this.player.setData("lastDamageAt", now);
    this.playerState.hp = Math.max(0, this.playerState.hp - damage);

    this.tweens.add({
      targets: this.player,
      alpha: 0.35,
      duration: 70,
      yoyo: true,
      repeat: 1
    });

    if (this.playerState.hp <= 0) {
      this.endRun("Defeat");
    }
  }

  private handleRoundFlow(): void {
    if (!this.isBossPhase && !this.isRoundTransition) {
      const elapsed = this.time.now - this.roundStartMs;
      if (elapsed >= this.roundDurationMs) {
        this.startNextRound();
      }
    }

    const enemies = this.enemies.getChildren() as Phaser.Physics.Arcade.Sprite[];
    for (const enemy of enemies) {
      if (!enemy.active) {
        continue;
      }

      const speed = (enemy.getData("speed") as number) ?? 80;
      this.physics.moveToObject(enemy, this.player, speed);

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

  private startNextRound(): void {
    this.isRoundTransition = true;
    this.roundNumber += 1;

    if (this.roundNumber > MAX_ROUND) {
      this.endRun("Victory");
      return;
    }

    this.enemies.clear(true, true);
    this.moneyDrops.clear(true, true);
    this.projectiles.clear(true, true);
    this.playerState.hp = this.playerState.maxHp;
    this.player.setData("lastDamageAt", 0);

    if (this.roundNumber === MAX_ROUND) {
      this.enterBossPhase();
      return;
    }

    this.statusLabel
      .setText(`Round ${this.roundNumber}`)
      .setColor("#9df7ff")
      .setVisible(true)
      .setAlpha(1);

    this.time.delayedCall(1_150, () => {
      this.statusLabel.setVisible(false);
      this.roundStartMs = this.time.now;
      this.roundDurationMs = getRoundDurationMs(this.roundNumber);
      this.nextSpawnMs = this.time.now + 260;
      this.isRoundTransition = false;
    });
  }

  private enterBossPhase(): void {
    this.isBossPhase = true;

    const spawnPoint = new Phaser.Math.Vector2(WORLD_WIDTH / 2, 64);
    this.statusLabel
      .setText("Final Boss")
      .setColor("#ff9fcf")
      .setVisible(true)
      .setAlpha(1);

    this.time.delayedCall(1_250, () => {
      this.statusLabel.setVisible(false);
      this.isRoundTransition = false;

      const boss = this.spawnEnemy("boss", spawnPoint);
      if (!boss) {
        return;
      }

      this.physics.moveToObject(boss, this.player, ENEMIES.boss.speed);
    });
  }

  private endRun(label: "Defeat" | "Victory"): void {
    this.player.disableBody(true, true);
    this.player.setActive(false).setVisible(false);

    this.statusLabel.setText(label).setColor("#ffe59a").setVisible(true);

    this.time.delayedCall(1800, () => {
      this.roundNumber = 1;
      this.roundDurationMs = getRoundDurationMs(1);
      this.roundStartMs = this.time.now;
      this.isBossPhase = false;
      this.isRoundTransition = false;
      this.playerState.hp = this.playerState.maxHp;
      this.playerState.level = 1;
      this.playerState.xp = 0;
      this.playerState.nextLevelXp = this.getNextLevelXp(1);
      this.playerState.damageMultiplier = 1;
      this.playerState.speed = 220;
      this.playerState.maxHp = 25;
      this.playerState.hp = this.playerState.maxHp;
      this.playerState.money = 0;
      this.scene.restart();
    });
  }

  private refreshHud(): void {
    const remainingMs = Math.max(0, this.roundDurationMs - (this.time.now - this.roundStartMs));
    const remainingSec = (remainingMs / 1000).toFixed(1);
    const weapon = WEAPONS[this.activeWeapon];

    this.roundLabel.setText(`Round: ${this.roundNumber} / ${MAX_ROUND}`);
    this.hpLabel.setText(`HP: ${this.playerState.hp} / ${this.playerState.maxHp}`);
    this.timerLabel.setText(this.isBossPhase ? "Timer: Boss phase" : `Timer: ${remainingSec}s`);
    this.enemiesLabel.setText(`Enemies: ${this.enemies.countActive(true)}`);
    this.levelLabel.setText(`Level: ${this.playerState.level}`);
    this.xpLabel.setText(`XP: ${this.playerState.xp} / ${this.playerState.nextLevelXp}`);
    this.moneyLabel.setText(`Money: ${this.playerState.money}`);
    const weaponDamage = Math.round(weapon.damage * this.playerState.damageMultiplier);
    this.weaponLabel.setText(`Weapon: ${weapon.label} (DMG ${weaponDamage}) - Keys 1/2/3`);
  }
}
