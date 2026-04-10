export const MAX_ROUND = 25;
export const SPAWN_WARNING_MS = 520;

export const getRoundDurationMs = (round: number): number => {
  return 22_000 + Math.min(30_000, round * 1_250);
};
