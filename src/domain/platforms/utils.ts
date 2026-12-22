import { PLATFORMS, REVERSED_PLATFORMS } from "./types";

import type { Platform, PlatformId } from "./types";

export function platformToInt(platform: Platform) {
  return PLATFORMS.get(platform);
}

export function intToPlatform(platform: PlatformId) {
  return REVERSED_PLATFORMS.get(platform);
}