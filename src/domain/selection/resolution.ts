import { SELECTION_CATEGORIES } from './categories';
import type { SelectionCategory, SelectionDocument, SelectionEntry, SelectionIdentifier } from './types';

type ResolvedSelection = {
    entries: SelectionEntry[];
    displayEntries: SelectionEntry[];
    missing: SelectionIdentifier[];
};

/**
 * Resolves a SelectionDocument against the catalogue.
 *
 * - Leaves the input document unchanged, including missing identifiers.
 * - Map-indexes catalogue entries for O(1) lookups.
 * - Preserves category and identifier order in both displayEntries and missing.
 */
export function resolveSelection(
    catalogue: readonly SelectionEntry[],
    document: SelectionDocument
): ResolvedSelection {
    const byKey = new Map(
        catalogue.map(entry => [`${entry.category}:${entry.selectionId}`, entry])
    );

    const entries: SelectionEntry[] = [];
    const displayEntries: SelectionEntry[] = [];
    const missing: SelectionIdentifier[] = [];

    const identifiersByCategory = {
        games: ['games', document.games],
        backlog: ['backlog', document.backlog],
        dlcs: ['dlcs', document.dlcs],
        planning: ['planning', document.planning],
    } satisfies { [K in SelectionCategory]: readonly [K, readonly string[]] };

    for (const [category, selectionIds] of Object.values(identifiersByCategory)) {
        for (const selectionId of selectionIds) {
            const entry = byKey.get(`${category}:${selectionId}`);

            if (entry) {
                entries.push(entry);
                displayEntries.push(entry);
                continue;
            }

            missing.push({ category, selectionId });
            displayEntries.push({ source: 'missing', category, selectionId });
        }
    }

    return { entries, displayEntries, missing };
}
