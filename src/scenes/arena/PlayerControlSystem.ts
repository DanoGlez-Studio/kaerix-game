import Phaser from "phaser";
import type { WeaponId } from "../../game/config/weapons";
import { getSelectedWeaponByKey, type MovementKeys } from "./bootstrap";

export class PlayerControlSystem {
  private readonly player: Phaser.Physics.Arcade.Sprite;
  private readonly keys: MovementKeys;

  constructor(player: Phaser.Physics.Arcade.Sprite, keys: MovementKeys) {
    this.player = player;
    this.keys = keys;
  }

  public updateActiveWeapon(current: WeaponId): WeaponId {
    return getSelectedWeaponByKey(this.keys.weaponKeys, current);
  }

  public applyMovement(speed: number): void {
    let velocityX = 0;
    let velocityY = 0;

    if (this.keys.cursors.left.isDown || this.keys.wasd.left.isDown) {
      velocityX -= 1;
    }
    if (this.keys.cursors.right.isDown || this.keys.wasd.right.isDown) {
      velocityX += 1;
    }
    if (this.keys.cursors.up.isDown || this.keys.wasd.up.isDown) {
      velocityY -= 1;
    }
    if (this.keys.cursors.down.isDown || this.keys.wasd.down.isDown) {
      velocityY += 1;
    }

    const movement = new Phaser.Math.Vector2(velocityX, velocityY);
    if (movement.lengthSq() > 0) {
      movement.normalize().scale(speed);
    }

    this.player.setVelocity(movement.x, movement.y);
  }

  public stop(): void {
    this.player.setVelocity(0, 0);
  }
}
