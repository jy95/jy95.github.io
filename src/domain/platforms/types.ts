export const PLATFORMS = {
  PC: 1,
  GBA: 2,
  PSP: 3,
  PS1: 4,
  PS2: 5,
  PS3: 6,
  SCUMMVM: 7,
} as const satisfies Record<string, number>;

export type Platform = keyof typeof PLATFORMS;
export type PlatformId = (typeof PLATFORMS)[Platform];

export const REVERSED_PLATFORMS = {
  1: "PC",
  2: "GBA",
  3: "PSP",
  4: "PS1",
  5: "PS2",
  6: "PS3",
  7: "SCUMMVM"
} as const satisfies Record<PlatformId, Platform>;