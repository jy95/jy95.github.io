import { buildPlaylistUrl, buildVideoUrl } from "@/domain/games";
import { renderSection } from "./markdown";
import type { DlcGroup, Platform, PublishedContent } from "./types";

const compareTitles = (left: PublishedContent, right: PublishedContent): number =>
    left.title < right.title ? -1 : left.title > right.title ? 1 : 0;

const youtubeUrl = ({ playlistId, videoId }: PublishedContent): string =>
    playlistId ? buildPlaylistUrl(playlistId) : buildVideoUrl(videoId ?? "");

function findDuplicateTitles(items: readonly PublishedContent[]): Set<string> {
    const counts = new Map<string, number>();
    for (const { title } of items) {
        counts.set(title, (counts.get(title) ?? 0) + 1);
    }
    return new Set([...counts].filter(([, count]) => count > 1).map(([title]) => title));
}

function renderPublishedItems(
    section: "Published games" | "Published DLCs",
    sourceItems: readonly PublishedContent[],
    platforms: readonly Platform[],
): string {
    const items = [...sourceItems].sort(compareTitles);
    const duplicateTitles = findDuplicateTitles(items);
    const platformNames = new Map(platforms.map(({ id, name }) => [id, name]));

    const lines = items.map((item) => {
        const platformName = duplicateTitles.has(item.title)
            ? platformNames.get(item.platform)
            : undefined;
        const label = platformName ? `${item.title} (${platformName})` : item.title;
        return `- [${label}](${youtubeUrl(item)})`;
    });

    return `${renderSection(section, "The complete list below is alphabetical.")}\n\n${lines.join("\n")}`;
}

export const renderPublishedGames = (
    games: readonly PublishedContent[],
    platforms: readonly Platform[],
): string => renderPublishedItems("Published games", games, platforms);

export const renderPublishedDlcs = (
    groups: readonly DlcGroup[],
    platforms: readonly Platform[],
): string => renderPublishedItems(
    "Published DLCs",
    groups.flatMap(({ dlcs }) => dlcs),
    platforms,
);
