import { extractGameCardProps } from "@/domain/games";
import { loadDlcGroups, loadPublishedGames, toPublishedGame } from "@/lib/gamesData";

import type { CardGame, YTUrlType } from "@/domain/games";

export async function resolveWatchContent(
    id: string,
    type: YTUrlType,
): Promise<CardGame | undefined> {
    // Only published content is offered by the watch routes' identifier catalogue.
    const [games, groups] = await Promise.all([loadPublishedGames(), loadDlcGroups()]);
    const entry = [...games, ...groups.flatMap(group => group.dlcs)].find(game => {
        const identity = extractGameCardProps(game);
        return identity.id === id && identity.url_type === type;
    });

    return entry ? toPublishedGame(entry) : undefined;
}
