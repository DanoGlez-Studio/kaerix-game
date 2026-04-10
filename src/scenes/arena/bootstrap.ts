import Phaser from "phaser";
import { WORLD_HEIGHT, WORLD_WIDTH } from "../../game/config/world";
import type { WeaponId } from "../../game/config/weapons";

export type MovementKeys = {
  cursors: Phaser.Types.Input.Keyboard.CursorKeys;
  wasd: {
    up: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
  };
  weaponKeys: Record<"one" | "two" | "three", Phaser.Input.Keyboard.Key>;
};

export const drawArenaBackground = (scene: Phaser.Scene): void => {
  scene.cameras.main.setBackgroundColor("#0a1019");

  const graphics = scene.add.graphics();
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
};

export const createPlayerSprite = (scene: Phaser.Scene): Phaser.Physics.Arcade.Sprite => {
  const textureKey = "player-circle";

  if (!scene.textures.exists(textureKey)) {
    const g = scene.add.graphics();
    g.fillStyle(0x5dd4ff, 1);
    g.fillCircle(16, 16, 16);
    g.generateTexture(textureKey, 32, 32);
    g.destroy();
  }

  const player = scene.physics.add.sprite(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, textureKey);
  player.setCollideWorldBounds(true);

  return player;
};

export const createArenaGroups = (scene: Phaser.Scene): {
  enemies: Phaser.Physics.Arcade.Group;
  projectiles: Phaser.Physics.Arcade.Group;
  moneyDrops: Phaser.Physics.Arcade.Group;
} => {
  const enemies = scene.physics.add.group({
    classType: Phaser.Physics.Arcade.Sprite,
    maxSize: 250
  });

  const projectiles = scene.physics.add.group({
    classType: Phaser.Physics.Arcade.Image,
    maxSize: 350,
    runChildUpdate: true
  });

  const moneyDrops = scene.physics.add.group({
    classType: Phaser.Physics.Arcade.Image,
    maxSize: 350
  });

  return { enemies, projectiles, moneyDrops };
};

export const createMovementKeys = (scene: Phaser.Scene): MovementKeys => {
  const keyboard = scene.input.keyboard;
  if (!keyboard) {
    throw new Error("Keyboard input is not available.");
  }

  const cursors = keyboard.createCursorKeys();

  const wasd = keyboard.addKeys({
    up: Phaser.Input.Keyboard.KeyCodes.W,
    left: Phaser.Input.Keyboard.KeyCodes.A,
    down: Phaser.Input.Keyboard.KeyCodes.S,
    right: Phaser.Input.Keyboard.KeyCodes.D
  }) as MovementKeys["wasd"];

  const weaponKeys = keyboard.addKeys({
    one: Phaser.Input.Keyboard.KeyCodes.ONE,
    two: Phaser.Input.Keyboard.KeyCodes.TWO,
    three: Phaser.Input.Keyboard.KeyCodes.THREE
  }) as MovementKeys["weaponKeys"];

  return { cursors, wasd, weaponKeys };
};

export const getSelectedWeaponByKey = (
  weaponKeys: MovementKeys["weaponKeys"],
  fallback: WeaponId
): WeaponId => {
  if (Phaser.Input.Keyboard.JustDown(weaponKeys.one)) {
    return "basic";
  }
  if (Phaser.Input.Keyboard.JustDown(weaponKeys.two)) {
    return "rapid";
  }
  if (Phaser.Input.Keyboard.JustDown(weaponKeys.three)) {
    return "heavy";
  }

  return fallback;
};
