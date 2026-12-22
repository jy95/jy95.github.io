const PLATFORM_ENTRIES = [
  ["PC", 1],
  ["GBA", 2],
  ["PSP", 3],
  ["PS1", 4],
  ["PS2", 5],
  ["PS3", 6],
  ["SCUMMVM", 7],
] as const satisfies readonly (readonly [string, number])[];

export type Platform = (typeof PLATFORM_ENTRIES)[number][0];
export type PlatformId = (typeof PLATFORM_ENTRIES)[number][1];

export const PLATFORMS = new Map<Platform, PlatformId>(PLATFORM_ENTRIES);

export const REVERSED_PLATFORMS = new Map<PlatformId, Platform>(
  PLATFORM_ENTRIES.map(([name, id]) => [id, name]),
);