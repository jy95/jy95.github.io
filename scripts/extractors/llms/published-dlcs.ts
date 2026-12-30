import { renderPublishedItems } from "./published-items";
import type { DlcGroup, Platform } from "./types";

export const renderPublishedDlcs = (
    groups: readonly DlcGroup[],
    platforms: readonly Platform[],
): string => renderPublishedItems(
    "Published DLCs",
    groups.flatMap(({ dlcs }) => dlcs),
    platforms,
);
