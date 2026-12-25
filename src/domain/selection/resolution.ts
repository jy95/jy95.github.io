import { SELECTION_CATEGORIES } from './categories';
import type { SelectionDocument, SelectionEntry, SelectionIdentifier } from './types';

type ResolvedSelection = {
    entries: SelectionEntry[];
    displayEntries: SelectionEntry[];
    missing: SelectionIdentifier[];
};

function getCategoryIds(document: SelectionDocument, category: typeof SELECTION_CATEGORIES[number]): string[] {
    switch (category) {
        case 'games':
            return document.games;
        case 'backlog':
            return document.backlog;
        case 'dlcs':
            return document.dlcs;
        case 'planning':
            return document.planning;
    }
}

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

    for (const category of SELECTION_CATEGORIES) {
        for (const selectionId of getCategoryIds(document, category)) {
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
