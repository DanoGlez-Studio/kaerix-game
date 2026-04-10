export type WeaponId = "basic" | "rapid" | "heavy";

export type WeaponConfig = {
  id: WeaponId;
  label: string;
  damage: number;
  fireRateMs: number;
  projectileSpeed: number;
  color: number;
};

export const WEAPONS: Record<WeaponId, WeaponConfig> = {
  basic: {
    id: "basic",
    label: "Basic",
    damage: 10,
    fireRateMs: 320,
    projectileSpeed: 420,
    color: 0xd5fff3
  },
  rapid: {
    id: "rapid",
    label: "Rapid",
    damage: 7,
    fireRateMs: 200,
    projectileSpeed: 500,
    color: 0xffd37d
  },
  heavy: {
    id: "heavy",
    label: "Heavy",
    damage: 16,
    fireRateMs: 520,
    projectileSpeed: 360,
    color: 0xff9f91
  }
};
