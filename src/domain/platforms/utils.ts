import { PLATFORMS } from "./types";

import type { Platform } from "./types";

export function platformToInt(platform: Platform) {
  return PLATFORMS[platform];
}

export function intToPlatform(platform: number) : Platform {
  return PLATFORMS[platform] as Platform;
}