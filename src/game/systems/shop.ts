import { WEAPONS, type WeaponId } from "../config/weapons";
import type { PlayerState } from "../types/player";

export type ShopOfferKind = "maxHp" | "speed" | "damage" | "heal" | "weapon";

export type ShopOffer = {
  id: string;
  kind: ShopOfferKind;
  title: string;
  description: string;
  cost: number;
  locked: boolean;
  value?: number;
  weaponId?: WeaponId;
};

const WEAPON_CHOICES: WeaponId[] = ["basic", "rapid", "heavy"];

export const createRandomShopOffer = (seed: number): ShopOffer => {
  const id = `${seed}-${Math.floor(Math.random() * 9990) + 10}`;
  const roll = Math.random();

  if (roll < 0.24) {
    return {
      id,
      kind: "maxHp",
      title: "Vitality",
      description: "+4 max HP and +4 current HP.",
      cost: 6,
      locked: false,
      value: 4
    };
  }

  if (roll < 0.46) {
    return {
      id,
      kind: "speed",
      title: "Agility",
      description: "+12 movement speed.",
      cost: 5,
      locked: false,
      value: 12
    };
  }

  if (roll < 0.68) {
    return {
      id,
      kind: "damage",
      title: "Training",
      description: "+10% weapon damage.",
      cost: 7,
      locked: false,
      value: 0.1
    };
  }

  if (roll < 0.82) {
    return {
      id,
      kind: "heal",
      title: "Medkit",
      description: "Restore HP to full.",
      cost: 4,
      locked: false
    };
  }

  const offeredWeapon = WEAPON_CHOICES[Math.floor(Math.random() * WEAPON_CHOICES.length)];

  return {
    id,
    kind: "weapon",
    title: "Weapon Pickup",
    description: `Equip ${WEAPONS[offeredWeapon].label}.`,
    cost: 8,
    locked: false,
    weaponId: offeredWeapon
  };
};

export const refillShopOffers = (
  offers: ShopOffer[],
  createOffer: () => ShopOffer,
  targetCount = 4
): ShopOffer[] => {
  const nextOffers = offers.filter((offer) => offer.locked);

  while (nextOffers.length < targetCount) {
    nextOffers.push(createOffer());
  }

  return nextOffers;
};

export const applyShopOfferToPlayer = (
  playerState: PlayerState,
  activeWeapon: WeaponId,
  offer: ShopOffer
): WeaponId => {
  if (offer.kind === "maxHp") {
    const gain = offer.value ?? 4;
    playerState.maxHp += gain;
    playerState.hp = Math.min(playerState.maxHp, playerState.hp + gain);
    return activeWeapon;
  }

  if (offer.kind === "speed") {
    playerState.speed += offer.value ?? 10;
    return activeWeapon;
  }

  if (offer.kind === "damage") {
    playerState.damageMultiplier += offer.value ?? 0.08;
    return activeWeapon;
  }

  if (offer.kind === "heal") {
    playerState.hp = playerState.maxHp;
    return activeWeapon;
  }

  if (offer.weaponId) {
    return offer.weaponId;
  }

  return activeWeapon;
};
