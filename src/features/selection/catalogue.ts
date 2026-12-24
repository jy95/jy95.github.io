import {
    loadBacklogGames,
    loadDlcGroups,
    loadPlanningGames,
    loadPublishedGames,
    toBacklogEntry,
    toPlanningEntry,
    toPublishedGame,
} from '@/lib/gamesData';
import { extractGameCardProps } from '@/domain/games';
import type { RawGame } from '@/domain/games';
import type { SelectionDocument, SelectionEntry } from '@/domain/selection/types';

/** Converts a published game into the entry shape shared by games and DLCs. */
const createPublishedSelectionEntry = (category: 'games' | 'dlcs') => (rawGame: RawGame): SelectionEntry => {
    const game = toPublishedGame(rawGame);
    return { source: 'published', category, game, selectionId: game.id };
};

/** Avoids loading a category's source data when the selection has no IDs in it. */
async function loadCategoryWhenSelected<T>(
    selectedIds: readonly string[],
    loadCategory: () => Promise<T[]>
): Promise<T[]> {
    return selectedIds.length > 0 ? loadCategory() : [];
}

/**
 * Builds entries only for requested IDs. The result follows selection order rather than
 * catalogue order, and the first matching source record wins when IDs are duplicated.
 */
function selectRequestedEntries<T>(
    selectedIds: readonly string[],
    sourceItems: readonly T[],
    getSelectionId: (sourceItem: T) => string,
    createSelectionEntry: (sourceItem: T) => SelectionEntry
): SelectionEntry[] {
    const requestedIds = new Set(selectedIds);
    const entriesById = new Map<string, SelectionEntry>();

    for (const sourceItem of sourceItems) {
        const selectionId = getSelectionId(sourceItem);

        // Skip unrequested records before converting them into heavier card objects.
        if (!requestedIds.has(selectionId) || entriesById.has(selectionId)) continue;

        entriesById.set(selectionId, createSelectionEntry(sourceItem));
    }

    return selectedIds.flatMap(selectionId => {
        const entry = entriesById.get(selectionId);
        return entry ? [entry] : [];
    });
}

/**
 * Loads only categories represented in the selection and converts only matching records.
 * Source files are still category-sized JSON datasets; this avoids loading unrelated
 * categories and avoids converting unrelated records into selection entries.
 */
export async function loadSelectionEntries(selectionDocument: SelectionDocument): Promise<SelectionEntry[]> {
    const [publishedGames, dlcGroups, planningGames, backlogGames] = await Promise.all([
        loadCategoryWhenSelected(selectionDocument.games, loadPublishedGames),
        loadCategoryWhenSelected(selectionDocument.dlcs, loadDlcGroups),
        loadCategoryWhenSelected(selectionDocument.planning, loadPlanningGames),
        loadCategoryWhenSelected(selectionDocument.backlog, loadBacklogGames),
    ]);

    const dlcGames = dlcGroups.flatMap(group => group.dlcs);

    return [
        ...selectRequestedEntries(
            selectionDocument.games,
            publishedGames,
            rawGame => extractGameCardProps(rawGame).id,
            createPublishedSelectionEntry('games')
        ),
        ...selectRequestedEntries(
            selectionDocument.backlog,
            backlogGames,
            backlogGame => backlogGame.id.toString(),
            backlogGame => {
                const game = toBacklogEntry(backlogGame);
                return { source: 'backlog', category: 'backlog', game, selectionId: game.id };
            }
        ),
        ...selectRequestedEntries(
            selectionDocument.dlcs,
            dlcGames,
            rawGame => extractGameCardProps(rawGame).id,
            createPublishedSelectionEntry('dlcs')
        ),
        ...selectRequestedEntries(
            selectionDocument.planning,
            planningGames,
            rawGame => extractGameCardProps(rawGame).id,
            rawGame => {
                const game = toPlanningEntry(rawGame);
                return { source: 'planning', category: 'planning', game, selectionId: game.id };
            }
        ),
    ];
}
