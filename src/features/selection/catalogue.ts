import { loadBacklogGames, loadDlcGroups, loadPlanningGames, loadPublishedGames, toBacklogEntry, toPlanningEntry, toPublishedGame } from '@/lib/gamesData';
import type { RawGame } from '@/domain/games';
import type { SelectionDocument, SelectionEntry } from '@/domain/selection/types';

const publishedEntry = (category: 'games' | 'dlcs') => (raw: RawGame): SelectionEntry => {
    const game = toPublishedGame(raw);
    return { source: 'published', category, game, selectionId: game.id };
};

async function loadWhenSelected<T>(
    ids: readonly string[],
    load: () => Promise<T[]>
): Promise<T[]> {
    return ids.length ? load() : [];
}

function selectEntries<T>(
    ids: readonly string[],
    source: readonly T[],
    createEntry: (item: T) => SelectionEntry
): SelectionEntry[] {
    const byId = new Map<string, SelectionEntry>();

    for (const item of source) {
        const entry = createEntry(item);
        if (!byId.has(entry.selectionId)) byId.set(entry.selectionId, entry);
    }

    return ids.flatMap(id => {
        const entry = byId.get(id);
        return entry ? [entry] : [];
    });
}

/** Loads only non-empty category sources and returns only the requested identifiers. */
export async function loadSelectionEntries(document: SelectionDocument): Promise<SelectionEntry[]> {
    const [games, dlcGroups, planning, backlog] = await Promise.all([
        loadWhenSelected(document.games, loadPublishedGames),
        loadWhenSelected(document.dlcs, loadDlcGroups),
        loadWhenSelected(document.planning, loadPlanningGames),
        loadWhenSelected(document.backlog, loadBacklogGames),
    ]);

    return [
        ...selectEntries(document.games, games, publishedEntry('games')),
        ...selectEntries(document.backlog, backlog, raw => {
            const game = toBacklogEntry(raw);
            return { source: 'backlog', category: 'backlog', game, selectionId: game.id };
        }),
        ...selectEntries(document.dlcs, dlcGroups.flatMap(group => group.dlcs), publishedEntry('dlcs')),
        ...selectEntries(document.planning, planning, raw => {
            const game = toPlanningEntry(raw);
            return { source: 'planning', category: 'planning', game, selectionId: game.id };
        }),
    ];
}
