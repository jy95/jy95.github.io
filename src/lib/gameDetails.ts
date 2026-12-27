import { extractGameCardProps } from "@/domain/games";
import type { GameDetailsResource, GameDetailsResponse } from "@/domain/games/details";
import {
    loadPublishedGames, loadDlcGroups, loadPlanningGames, loadBacklogGames,
    toPublishedGame, toPlanningEntry, toBacklogEntry,
} from "@/lib/gamesData";

export async function resolveGameDetailsFor(
    resource: GameDetailsResource,
    id: string,
): Promise<GameDetailsResponse | undefined> {
    switch (resource) {
        case "games": {
            const game = (await loadPublishedGames()).find((entry) => extractGameCardProps(entry).id === id);
            return game ? { source: "published", game: toPublishedGame(game) } : undefined;
        }
        case "dlcs": {
            type Dlc = Awaited<ReturnType<typeof loadDlcGroups>>[number]["dlcs"][number];
            let dlc: Dlc | undefined;
            for (const group of await loadDlcGroups()) {
                dlc = group.dlcs.find((entry) => extractGameCardProps(entry).id === id);
                if (dlc) break;
            }
            return dlc ? { source: "published", category: "dlcs", game: toPublishedGame(dlc) } : undefined;
        }
        case "planning": {
            const game = (await loadPlanningGames()).find((entry) => extractGameCardProps(entry).id === id);
            return game ? { source: "planning", game: toPlanningEntry(game) } : undefined;
        }
        case "backlog": {
            const game = (await loadBacklogGames()).find((entry) => entry.id.toString() === id);
            return game ? { source: "backlog", game: toBacklogEntry(game) } : undefined;
        }
    }
}

export async function gameDetailStaticParamsFor(resource: GameDetailsResource): Promise<{ id: string }[]> {
    switch (resource) {
        case "games":
            return (await loadPublishedGames()).map(game => ({ id: extractGameCardProps(game).id }));
        case "dlcs":
            return (await loadDlcGroups()).flatMap(group =>
                group.dlcs.map(game => ({ id: extractGameCardProps(game).id })),
            );
        case "planning":
            return (await loadPlanningGames()).map(game => ({ id: extractGameCardProps(game).id }));
        case "backlog":
            return (await loadBacklogGames()).map(game => ({ id: String(game.id) }));
    }
}
