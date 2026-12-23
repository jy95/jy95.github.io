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
            const dlc = (await loadDlcGroups()).flatMap((group) => group.dlcs)
                .find((entry) => extractGameCardProps(entry).id === id);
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

/** Compatibility resolver for the historical /games/detail/[id] route. */
export async function resolveGameDetails(id: string): Promise<GameDetailsResponse | undefined> {
    for (const resource of ["games", "dlcs", "planning", "backlog"] as const) {
        const details = await resolveGameDetailsFor(resource, id);
        if (details) return details;
    }
    return undefined;
}

/** Enumerate the same sources and identities used by the runtime resolver. */
export async function gameDetailStaticParams(): Promise<{ id: string }[]> {
    const [published, groups, planning, backlog] = await Promise.all([
        loadPublishedGames(), loadDlcGroups(), loadPlanningGames(), loadBacklogGames(),
    ]);
    return [
        ...published.map(game => ({ id: extractGameCardProps(game).id })),
        ...groups.flatMap(group => group.dlcs.map(game => ({ id: extractGameCardProps(game).id }))),
        ...planning.map(game => ({ id: extractGameCardProps(game).id })),
        ...backlog.map(game => ({ id: String(game.id) })),
    ];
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
