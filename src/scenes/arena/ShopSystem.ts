import Phaser from "phaser";
import type { WeaponId } from "../../game/config/weapons";
import {
  applyShopOfferToPlayer,
  createRandomShopOffer,
  refillShopOffers,
  type ShopOffer
} from "../../game/systems/shop";
import { WORLD_HEIGHT, WORLD_WIDTH } from "../../game/config/world";
import type { PlayerState } from "../../game/types/player";

type ShopKeys = {
  up: Phaser.Input.Keyboard.Key;
  down: Phaser.Input.Keyboard.Key;
  buy: Phaser.Input.Keyboard.Key;
  reroll: Phaser.Input.Keyboard.Key;
  lock: Phaser.Input.Keyboard.Key;
  continue: Phaser.Input.Keyboard.Key;
};

export class ShopSystem {
  private readonly scene: Phaser.Scene;

  private keys!: ShopKeys;
  private isOpenFlag = false;
  private offers: ShopOffer[] = [];
  private selectionIndex = 0;
  private rerollCost = 1;

  private container!: Phaser.GameObjects.Container;
  private moneyText!: Phaser.GameObjects.Text;
  private hintText!: Phaser.GameObjects.Text;
  private offerTexts: Phaser.GameObjects.Text[] = [];
  private infoText!: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  public initialize(): void {
    this.createInput();
    this.createUi();
  }

  public isOpen(): boolean {
    return this.isOpenFlag;
  }

  public open(playerState: PlayerState): void {
    this.isOpenFlag = true;
    this.rerollCost = 1;
    this.selectionIndex = 0;
    this.offers = refillShopOffers(this.offers, () => createRandomShopOffer(this.scene.time.now), 4);
    this.infoText.setText("Choose upgrades, then continue.");
    this.container.setVisible(true);
    this.render(playerState);
  }

  public close(): void {
    this.isOpenFlag = false;
    this.container.setVisible(false);
    this.infoText.setText("");
  }

  public reset(): void {
    this.offers = [];
    this.selectionIndex = 0;
    this.rerollCost = 1;
    this.close();
  }

  public handleInput(
    playerState: PlayerState,
    activeWeapon: WeaponId
  ): { activeWeapon: WeaponId; continueToNextRound: boolean } {
    let nextWeapon = activeWeapon;

    if (Phaser.Input.Keyboard.JustDown(this.keys.up)) {
      this.selectionIndex = Phaser.Math.Wrap(this.selectionIndex - 1, 0, this.offers.length);
      this.render(playerState);
      return { activeWeapon: nextWeapon, continueToNextRound: false };
    }

    if (Phaser.Input.Keyboard.JustDown(this.keys.down)) {
      this.selectionIndex = Phaser.Math.Wrap(this.selectionIndex + 1, 0, this.offers.length);
      this.render(playerState);
      return { activeWeapon: nextWeapon, continueToNextRound: false };
    }

    if (Phaser.Input.Keyboard.JustDown(this.keys.buy)) {
      nextWeapon = this.buySelectedOffer(playerState, nextWeapon);
      this.render(playerState);
      return { activeWeapon: nextWeapon, continueToNextRound: false };
    }

    if (Phaser.Input.Keyboard.JustDown(this.keys.reroll)) {
      this.rerollOffers(playerState);
      this.render(playerState);
      return { activeWeapon: nextWeapon, continueToNextRound: false };
    }

    if (Phaser.Input.Keyboard.JustDown(this.keys.lock)) {
      this.toggleOfferLock();
      this.render(playerState);
      return { activeWeapon: nextWeapon, continueToNextRound: false };
    }

    if (Phaser.Input.Keyboard.JustDown(this.keys.continue)) {
      this.close();
      return { activeWeapon: nextWeapon, continueToNextRound: true };
    }

    return { activeWeapon: nextWeapon, continueToNextRound: false };
  }

  private createInput(): void {
    const keyboard = this.scene.input.keyboard;
    if (!keyboard) {
      throw new Error("Keyboard input is not available.");
    }

    this.keys = keyboard.addKeys({
      up: Phaser.Input.Keyboard.KeyCodes.UP,
      down: Phaser.Input.Keyboard.KeyCodes.DOWN,
      buy: Phaser.Input.Keyboard.KeyCodes.ENTER,
      reroll: Phaser.Input.Keyboard.KeyCodes.R,
      lock: Phaser.Input.Keyboard.KeyCodes.L,
      continue: Phaser.Input.Keyboard.KeyCodes.SPACE
    }) as ShopKeys;
  }

  private createUi(): void {
    const panel = this.scene.add
      .rectangle(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, 700, 420, 0x0d1523, 0.95)
      .setStrokeStyle(2, 0x6b91c2, 0.75);

    const titleText = this.scene.add
      .text(WORLD_WIDTH / 2, WORLD_HEIGHT / 2 - 176, "Shop", {
        color: "#d8ecff",
        fontSize: "34px",
        fontStyle: "700",
        fontFamily: "Space Grotesk, sans-serif"
      })
      .setOrigin(0.5);

    this.moneyText = this.scene.add
      .text(WORLD_WIDTH / 2, WORLD_HEIGHT / 2 - 138, "", {
        color: "#99ffc9",
        fontSize: "18px",
        fontFamily: "Space Grotesk, sans-serif"
      })
      .setOrigin(0.5);

    for (let i = 0; i < 4; i += 1) {
      const offerText = this.scene.add.text(WORLD_WIDTH / 2 - 300, WORLD_HEIGHT / 2 - 92 + i * 64, "", {
        color: "#deebff",
        fontSize: "20px",
        fontFamily: "Space Grotesk, sans-serif"
      });
      this.offerTexts.push(offerText);
    }

    this.hintText = this.scene.add
      .text(
        WORLD_WIDTH / 2,
        WORLD_HEIGHT / 2 + 146,
        "Up/Down: Select | Enter: Buy | R: Reroll | L: Lock | Space: Continue",
        {
          color: "#a7bddb",
          fontSize: "15px",
          fontFamily: "Space Grotesk, sans-serif"
        }
      )
      .setOrigin(0.5);

    this.infoText = this.scene.add
      .text(WORLD_WIDTH / 2, WORLD_HEIGHT / 2 + 178, "", {
        color: "#ffd9a5",
        fontSize: "16px",
        fontFamily: "Space Grotesk, sans-serif"
      })
      .setOrigin(0.5);

    this.container = this.scene.add.container(0, 0, [
      panel,
      titleText,
      this.moneyText,
      ...this.offerTexts,
      this.hintText,
      this.infoText
    ]);

    this.container.setDepth(30).setVisible(false);
  }

  private toggleOfferLock(): void {
    const selected = this.offers[this.selectionIndex];
    if (!selected) {
      return;
    }

    selected.locked = !selected.locked;
    this.infoText.setText(selected.locked ? "Offer locked for next shop." : "Offer unlocked.");
  }

  private rerollOffers(playerState: PlayerState): void {
    if (playerState.money < this.rerollCost) {
      this.infoText.setText("Not enough money to reroll.");
      return;
    }

    playerState.money -= this.rerollCost;
    this.rerollCost += 1;
    this.offers = refillShopOffers(this.offers, () => createRandomShopOffer(this.scene.time.now), 4);
    this.selectionIndex = Phaser.Math.Clamp(this.selectionIndex, 0, this.offers.length - 1);
    this.infoText.setText("Shop rerolled.");
  }

  private buySelectedOffer(playerState: PlayerState, activeWeapon: WeaponId): WeaponId {
    const selected = this.offers[this.selectionIndex];
    if (!selected) {
      return activeWeapon;
    }

    if (playerState.money < selected.cost) {
      this.infoText.setText("Not enough money.");
      return activeWeapon;
    }

    playerState.money -= selected.cost;
    const nextWeapon = applyShopOfferToPlayer(playerState, activeWeapon, selected);

    this.offers.splice(this.selectionIndex, 1);
    this.offers.push(createRandomShopOffer(this.scene.time.now));
    this.selectionIndex = Phaser.Math.Clamp(this.selectionIndex, 0, this.offers.length - 1);

    this.infoText.setText(`Bought: ${selected.title}`);

    return nextWeapon;
  }

  private render(playerState: PlayerState): void {
    this.moneyText.setText(`Money: ${playerState.money} | Reroll Cost: ${this.rerollCost}`);

    for (let i = 0; i < this.offerTexts.length; i += 1) {
      const text = this.offerTexts[i];
      const offer = this.offers[i];

      if (!offer) {
        text.setText("");
        continue;
      }

      const isSelected = i === this.selectionIndex;
      const canAfford = playerState.money >= offer.cost;
      const marker = isSelected ? ">" : " ";
      const lockTag = offer.locked ? " [LOCK]" : "";

      text.setText(`${marker} ${offer.title} (${offer.cost})${lockTag}\n   ${offer.description}`);
      text.setColor(canAfford ? "#deebff" : "#b07a7a");
      text.setAlpha(isSelected ? 1 : 0.84);
    }
  }
}
