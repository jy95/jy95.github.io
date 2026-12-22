export enum PLATFORMS {
  PC = 1,
  GBA = 2,
  PSP = 3,
  PS1 = 4,
  PS2 = 5,
  PS3 = 6,
  SCUMMVM = 7
};

export type Platform = keyof typeof PLATFORMS;