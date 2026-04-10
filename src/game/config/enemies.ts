export type EnemyKind = "base" | "sprinter" | "armored" | "boss";

export type EnemyConfig = {
  kind: EnemyKind;
  hp: number;
  speed: number;
  contactDamage: number;
  xpReward: number;
  money: number;
  color: number;
  radius: number;
};

export const ENEMIES: Record<EnemyKind, EnemyConfig> = {
  base: {
    kind: "base",
    hp: 10,
    speed: 90,
    contactDamage: 6,
    xpReward: 10,
    money: 1,
    color: 0xff6f61,
    radius: 12
  },
  sprinter: {
    kind: "sprinter",
    hp: 15,
    speed: 145,
    contactDamage: 9,
    xpReward: 16,
    money: 2,
    color: 0xff9f43,
    radius: 12
  },
  armored: {
    kind: "armored",
    hp: 20,
    speed: 78,
    contactDamage: 12,
    xpReward: 24,
    money: 3,
    color: 0xb2c1d9,
    radius: 13
  },
  boss: {
    kind: "boss",
    hp: 580,
    speed: 74,
    contactDamage: 18,
    xpReward: 320,
    money: 30,
    color: 0xdb4f9a,
    radius: 30
  }
};

export const pickEnemyKindForRound = (round: number): EnemyKind => {
  if (round < 4) {
    return "base";
  }

  const roll = Math.random();
  const sprinterChance = Math.min(0.5, 0.12 + round * 0.016);
  let armoredChance = Math.min(0.65, Math.max(0, (round - 5) * 0.025));

  if (round >= 16) {
    armoredChance = Math.max(armoredChance, 0.45);
  }

  const totalSpecialChance = Math.min(0.92, sprinterChance + armoredChance);
  const normalizedArmoredChance = totalSpecialChance > 0 ? (armoredChance / (sprinterChance + armoredChance)) * totalSpecialChance : 0;

  if (roll < normalizedArmoredChance) {
    return "armored";
  }
  if (roll < totalSpecialChance) {
    return "sprinter";
  }

  return "base";
};
