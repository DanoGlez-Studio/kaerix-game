import Phaser from "phaser";

type PlayerState = {
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  fireRateMs: number;
  money: number;
};

const WORLD_WIDTH = 960;
const WORLD_HEIGHT = 540;
const WAVE_DURATION_MS = 30_000;
const SPAWN_WARNING_MS = 520;

export class ArenaScene extends Phaser.Scene {
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: {
    up: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
  };

  private player!: Phaser.Physics.Arcade.Sprite;
  private enemies!: Phaser.Physics.Arcade.Group;
  private projectiles!: Phaser.Physics.Arcade.Group;
  private moneyDrops!: Phaser.Physics.Arcade.Group;

  private playerState: PlayerState = {
    hp: 100,
    maxHp: 100,
    speed: 220,
    damage: 20,
    fireRateMs: 320,
    money: 0
  };

  private waveStartMs = 0;
  private nextSpawnMs = 0;
  private nextShotMs = 0;

  private hpLabel!: Phaser.GameObjects.Text;
  private timerLabel!: Phaser.GameObjects.Text;
  private enemiesLabel!: Phaser.GameObjects.Text;
  private moneyLabel!: Phaser.GameObjects.Text;
  private statusLabel!: Phaser.GameObjects.Text;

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

    this.waveStartMs = this.time.now;
    this.nextSpawnMs = this.time.now + 300;
    this.nextShotMs = this.time.now + 250;
  }

  update(): void {
    if (!this.player.active) {
      return;
    }

    this.handlePlayerMovement();
    this.handleEnemySpawning();
    this.handlePlayerAutoAttack();
    this.handleWaveCompletion();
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
      maxSize: 200
    });

    this.projectiles = this.physics.add.group({
      classType: Phaser.Physics.Arcade.Image,
      maxSize: 250,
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
  }

  private createHud(): void {
    const baseStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      color: "#e7f0ff",
      fontSize: "18px",
      fontFamily: "Space Grotesk, sans-serif"
    };

    this.hpLabel = this.add.text(14, 10, "HP: 100 / 100", baseStyle).setDepth(5);
    this.timerLabel = this.add.text(14, 34, "Wave: 30.0s", baseStyle).setDepth(5);
    this.enemiesLabel = this.add.text(14, 58, "Enemies: 0", baseStyle).setDepth(5);
    this.moneyLabel = this.add.text(14, 82, "Money: 0", baseStyle).setDepth(5);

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
  }

  private configureCollisions(): void {
    this.physics.add.overlap(this.projectiles, this.enemies, (projectile, enemy) => {
      const bullet = projectile as Phaser.Physics.Arcade.Image;
      const foe = enemy as Phaser.Physics.Arcade.Sprite;

      if (!bullet.active || !foe.active) {
        return;
      }

      bullet.destroy();
      this.handleEnemyKilled(foe);
    });

    this.physics.add.overlap(this.player, this.enemies, () => {
      this.applyContactDamage();
    });

    this.physics.add.overlap(this.player, this.moneyDrops, (_, money) => {
      const pickup = money as Phaser.Physics.Arcade.Image;

      if (!pickup.active) {
        return;
      }

      pickup.destroy();
      this.playerState.money += 1;
    });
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
    if (this.time.now < this.nextSpawnMs) {
      return;
    }

    const elapsedRatio = Phaser.Math.Clamp((this.time.now - this.waveStartMs) / WAVE_DURATION_MS, 0, 1);
    const spawnEveryMs = Phaser.Math.Linear(760, 260, elapsedRatio);
    this.nextSpawnMs = this.time.now + spawnEveryMs;

    const spawnPoint = this.randomSpawnPointOutsidePlayerView();
    this.showSpawnWarning(spawnPoint);
  }

  private showSpawnWarning(spawnPoint: Phaser.Math.Vector2): void {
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

      const enemy = this.spawnEnemy(spawnPoint);
      if (!enemy) {
        return;
      }

      const elapsedRatio = Phaser.Math.Clamp((this.time.now - this.waveStartMs) / WAVE_DURATION_MS, 0, 1);
      this.physics.moveToObject(enemy, this.player, 70 + 80 * elapsedRatio);
    });
  }

  private spawnEnemy(spawn: Phaser.Math.Vector2): Phaser.Physics.Arcade.Sprite | null {
    const textureKey = "enemy-circle";

    if (!this.textures.exists(textureKey)) {
      const g = this.add.graphics();
      g.fillStyle(0xff6f61, 1);
      g.fillCircle(12, 12, 12);
      g.generateTexture(textureKey, 24, 24);
      g.destroy();
    }

    const enemy = this.enemies.create(spawn.x, spawn.y, textureKey) as Phaser.Physics.Arcade.Sprite | null;

    if (!enemy) {
      return null;
    }

    enemy.setData("createdAt", this.time.now);
    enemy.setCollideWorldBounds(false);

    return enemy;
  }

  private randomSpawnPointOutsidePlayerView(): Phaser.Math.Vector2 {
    const margin = 28;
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

  private handleEnemyKilled(enemy: Phaser.Physics.Arcade.Sprite): void {
    this.spawnMoney(enemy.x, enemy.y);
    enemy.destroy();
  }

  private spawnMoney(x: number, y: number): void {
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

  private handlePlayerAutoAttack(): void {
    if (this.time.now < this.nextShotMs) {
      return;
    }

    this.nextShotMs = this.time.now + this.playerState.fireRateMs;

    const target = this.findNearestEnemy();
    if (!target) {
      return;
    }

    const bulletTexture = "bullet-dot";
    if (!this.textures.exists(bulletTexture)) {
      const g = this.add.graphics();
      g.fillStyle(0xd5fff3, 1);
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

    this.physics.moveToObject(projectile, target, 420);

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

  private applyContactDamage(): void {
    if (!this.player.active) {
      return;
    }

    const now = this.time.now;
    const lastDamageAt = (this.player.getData("lastDamageAt") as number | undefined) ?? 0;

    if (now - lastDamageAt < 340) {
      return;
    }

    this.player.setData("lastDamageAt", now);
    this.playerState.hp = Math.max(0, this.playerState.hp - 7);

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

  private handleWaveCompletion(): void {
    const elapsed = this.time.now - this.waveStartMs;
    if (elapsed >= WAVE_DURATION_MS) {
      this.endRun("Wave Clear");
    }

    const enemies = this.enemies.getChildren() as Phaser.Physics.Arcade.Sprite[];
    for (const enemy of enemies) {
      if (!enemy.active) {
        continue;
      }

      this.physics.moveToObject(enemy, this.player, 80);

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

  private endRun(label: "Defeat" | "Wave Clear"): void {
    this.player.disableBody(true, true);
    this.player.setActive(false).setVisible(false);

    this.statusLabel.setText(label).setVisible(true);

    this.time.delayedCall(1800, () => {
      this.playerState.hp = this.playerState.maxHp;
      this.playerState.money = 0;
      this.scene.restart();
    });
  }

  private refreshHud(): void {
    const remainingMs = Math.max(0, WAVE_DURATION_MS - (this.time.now - this.waveStartMs));
    const remainingSec = (remainingMs / 1000).toFixed(1);

    this.hpLabel.setText(`HP: ${this.playerState.hp} / ${this.playerState.maxHp}`);
    this.timerLabel.setText(`Wave: ${remainingSec}s`);
    this.enemiesLabel.setText(`Enemies: ${this.enemies.countActive(true)}`);
    this.moneyLabel.setText(`Money: ${this.playerState.money}`);
  }
}
