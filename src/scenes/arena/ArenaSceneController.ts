import Phaser from "phaser";
import { WEAPONS, type WeaponId } from "../../game/config/weapons";
import type { PlayerState } from "../../game/types/player";
import { CombatSystem } from "./CombatSystem";
import { EnemyFactory } from "./EnemyFactory";
import { HudSystem } from "./HudSystem";
import { LevelSystem } from "./LevelSystem";
import { PlayerControlSystem } from "./PlayerControlSystem";
import { RunPhaseSystem } from "./RunPhaseSystem";
import { ShopSystem } from "./ShopSystem";
import { WaveSystem } from "./WaveSystem";
import {
  createArenaGroups,
  createMovementKeys,
  createPlayerSprite,
  drawArenaBackground,
  type MovementKeys
} from "./bootstrap";
import { getNextLevelXp } from "./progression";

export class ArenaSceneController extends Phaser.Scene {
  private movementKeys!: MovementKeys;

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
  private nextShotMs = 0;

  private hud!: HudSystem;
  private shopSystem!: ShopSystem;
  private waveSystem!: WaveSystem;
  private combatSystem!: CombatSystem;
  private enemyFactory!: EnemyFactory;
  private playerControl!: PlayerControlSystem;
  private levelSystem!: LevelSystem;
  private runPhaseSystem!: RunPhaseSystem;

  constructor() {
    super("ArenaScene");
  }

  create(): void {
    drawArenaBackground(this);

    this.player = createPlayerSprite(this);
    const groups = createArenaGroups(this);
    this.enemies = groups.enemies;
    this.projectiles = groups.projectiles;
    this.moneyDrops = groups.moneyDrops;

    this.movementKeys = createMovementKeys(this);
    this.playerControl = new PlayerControlSystem(this.player, this.movementKeys);

    this.hud = new HudSystem(this);
    this.hud.initialize();

    this.shopSystem = new ShopSystem(this);
    this.shopSystem.initialize();

    this.waveSystem = new WaveSystem(this);
    this.waveSystem.initialize(this.time.now);

    this.enemyFactory = new EnemyFactory(this, this.enemies);
    this.levelSystem = new LevelSystem(
      this,
      this.player,
      this.hud,
      this.playerState,
      () => this.shopSystem.isOpen()
    );
    this.levelSystem.initialize();

    this.runPhaseSystem = new RunPhaseSystem(
      this,
      this.player,
      this.enemies,
      this.projectiles,
      this.moneyDrops,
      this.enemyFactory,
      this.hud,
      this.shopSystem,
      this.waveSystem
    );

    this.combatSystem = new CombatSystem(
      this,
      this.player,
      this.enemies,
      this.projectiles,
      this.moneyDrops,
      this.playerState
    );

    this.combatSystem.configure(
      ({ xpReward }) => {
        this.levelSystem.grantXp(xpReward);
        if (this.waveSystem.isBossActive() && this.enemies.countActive(true) === 0) {
          this.endRun("Victory");
        }
      },
      () => this.endRun("Defeat")
    );

    this.nextShotMs = this.time.now + 250;
  }

  update(): void {
    if (!this.player.active) {
      this.hud.clearEnemyHealthBars();
      return;
    }

    if (this.shopSystem.isOpen()) {
      this.playerControl.stop();
      const result = this.shopSystem.handleInput(this.playerState, this.activeWeapon);
      this.activeWeapon = result.activeWeapon;
      if (result.continueToNextRound) {
        this.runPhaseSystem.startNextRound(() => this.endRun("Victory"));
      }
      this.refreshHud();
      return;
    }

    this.activeWeapon = this.playerControl.updateActiveWeapon(this.activeWeapon);
    this.playerControl.applyMovement(this.playerState.speed);

    this.nextShotMs = this.combatSystem.updateAutoAttack(
      this.activeWeapon,
      this.playerState.damageMultiplier,
      this.time.now,
      this.nextShotMs
    );

    const waveUpdate = this.waveSystem.update(this.player, this.enemies, this.shopSystem.isOpen(), (kind, spawn) => {
      return this.enemyFactory.spawn(kind, spawn);
    });

    if (waveUpdate.shouldOpenShop) {
      this.runPhaseSystem.openShopPhase(this.playerState);
    }

    this.hud.drawEnemyHealthBars(this.enemies.getChildren() as Phaser.Physics.Arcade.Sprite[]);
    this.refreshHud();
  }

  private endRun(label: "Defeat" | "Victory"): void {
    this.player.disableBody(true, true);
    this.player.setActive(false).setVisible(false);
    this.hud.showStatus(label, "#ffe59a");

    this.time.delayedCall(1800, () => {
      this.shopSystem.reset();
      this.waveSystem.reset(this.time.now);
      this.playerState.hp = 25;
      this.playerState.maxHp = 25;
      this.playerState.speed = 220;
      this.playerState.level = 1;
      this.playerState.xp = 0;
      this.playerState.nextLevelXp = getNextLevelXp(1);
      this.playerState.damageMultiplier = 1;
      this.playerState.money = 0;
      this.activeWeapon = "basic";
      this.scene.restart();
    });
  }

  private refreshHud(): void {
    const remainingMs = Math.max(0, this.waveSystem.getRoundDurationMs() - (this.time.now - this.waveSystem.getRoundStartMs()));
    const remainingSec = (remainingMs / 1000).toFixed(1);
    const weapon = WEAPONS[this.activeWeapon];
    const weaponDamage = Math.round(weapon.damage * this.playerState.damageMultiplier);

    this.hud.update({
      roundNumber: this.waveSystem.getRoundNumber(),
      hp: this.playerState.hp,
      maxHp: this.playerState.maxHp,
      isShopOpen: this.shopSystem.isOpen(),
      isBossPhase: this.waveSystem.isBossActive(),
      remainingSeconds: remainingSec,
      enemyCount: this.enemies.countActive(true),
      level: this.playerState.level,
      xp: this.playerState.xp,
      nextLevelXp: this.playerState.nextLevelXp,
      money: this.playerState.money,
      weaponLabel: `Weapon: ${weapon.label} (DMG ${weaponDamage}) - Keys 1/2/3`
    });
  }
}
