import { PLATFORMS, REVERSED_PLATFORMS } from "./types";

import type { Platform, PlatformId } from "./types";

export function platformToInt(platform: Platform) {
  return PLATFORMS[`${platform}`];
}

export function intToPlatform(platform: PlatformId): Platform {
  return REVERSED_PLATFORMS[platform];
}