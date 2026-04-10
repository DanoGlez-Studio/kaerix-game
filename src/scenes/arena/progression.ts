import type { PlayerState } from "../../game/types/player";

export const getNextLevelXp = (level: number): number => {
  return Math.round(40 + level * 18 + level * level * 2.5);
};

export const grantXpWithLevelUps = (
  playerState: PlayerState,
  amount: number,
  onLevelUp: (newLevel: number) => void
): void => {
  playerState.xp += amount;

  while (playerState.xp >= playerState.nextLevelXp) {
    playerState.xp -= playerState.nextLevelXp;
    playerState.level += 1;
    playerState.maxHp += 3;
    playerState.hp = playerState.maxHp;
    playerState.speed += 4;
    playerState.damageMultiplier += 0.08;
    playerState.nextLevelXp = getNextLevelXp(playerState.level);
    onLevelUp(playerState.level);
  }
};
