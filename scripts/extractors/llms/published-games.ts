import { renderPublishedItems } from "./published-items";
import type { Platform, PublishedContent } from "./types";

export const renderPublishedGames = (
    games: readonly PublishedContent[],
    platforms: readonly Platform[],
): string => renderPublishedItems("Published games", games, platforms);
