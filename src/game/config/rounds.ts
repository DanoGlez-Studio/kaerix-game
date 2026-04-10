import Phaser from "phaser";

export const MAX_ROUND = 25;
export const SPAWN_WARNING_MS = 520;

export const getRoundDurationMs = (round: number): number => {
  return 22_000 + Math.min(30_000, round * 1_250);
};

export const getSpawnIntervalMs = (round: number, elapsedRatio: number): number => {
  const pressure = 1 + (round - 1) * 0.08;
  const scaled = Phaser.Math.Linear(760, 220, elapsedRatio) / pressure;

  return Math.max(70, scaled);
};

export const getSpawnBurstCount = (round: number, remainingRatio: number): number => {
  let burst = 1 + Math.floor((round - 1) / 7);

  if (remainingRatio <= 0.22) {
    burst += 1;
  }
  if (remainingRatio <= 0.1) {
    burst += 1;
  }

  return Math.min(5, burst);
};
