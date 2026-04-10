export type EnemyKind = "base" | "sprinter" | "armored" | "boss";

export type EnemyConfig = {
  kind: EnemyKind;
  hp: number;
  speed: number;
  money: number;
  color: number;
  radius: number;
};

export const ENEMIES: Record<EnemyKind, EnemyConfig> = {
  base: {
    kind: "base",
    hp: 10,
    speed: 90,
    money: 1,
    color: 0xff6f61,
    radius: 12
  },
  sprinter: {
    kind: "sprinter",
    hp: 15,
    speed: 145,
    money: 2,
    color: 0xff9f43,
    radius: 12
  },
  armored: {
    kind: "armored",
    hp: 20,
    speed: 78,
    money: 3,
    color: 0xb2c1d9,
    radius: 13
  },
  boss: {
    kind: "boss",
    hp: 580,
    speed: 74,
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
  const sprinterChance = Math.min(0.58, 0.12 + round * 0.02);
  const armoredChance = Math.min(0.42, Math.max(0, (round - 5) * 0.018));

  if (roll < armoredChance) {
    return "armored";
  }
  if (roll < armoredChance + sprinterChance) {
    return "sprinter";
  }

  return "base";
};
