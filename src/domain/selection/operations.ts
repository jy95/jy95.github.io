import type { SelectionCategory, SelectionDocument } from './types';

/** Removes duplicate IDs without changing their first-seen order. */
const uniqueIds = (selectionIds: string[]): string[] => [...new Set(selectionIds)];

/** Creates a document with every category present, including when it has no entries. */
export const emptySelection = (): SelectionDocument => ({
    games: [],
    backlog: [],
    dlcs: [],
    planning: [],
});

/** Merges personal and imported selections, preserving category order and removing duplicates. */
export const mergeSelections = (
    personalSelection: SelectionDocument,
    importedSelection: SelectionDocument
): SelectionDocument => ({
    games: uniqueIds([...personalSelection.games, ...importedSelection.games]),
    backlog: uniqueIds([...personalSelection.backlog, ...importedSelection.backlog]),
    dlcs: uniqueIds([...personalSelection.dlcs, ...importedSelection.dlcs]),
    planning: uniqueIds([...personalSelection.planning, ...importedSelection.planning]),
});

function toggleIdInList(selectionIds: string[], selectionId: string): string[] {
    return selectionIds.includes(selectionId)
        ? selectionIds.filter(currentId => currentId !== selectionId)
        : [...selectionIds, selectionId];
}

/** Toggles one ID in one category without mutating the original selection document. */
export function toggleSelectionId(
    selectionDocument: SelectionDocument,
    category: SelectionCategory,
    selectionId: string
): SelectionDocument {
    // Keep these assignments explicit: the category keys are part of the shared-document format.
    switch (category) {
        case 'games':
            return { ...selectionDocument, games: toggleIdInList(selectionDocument.games, selectionId) };
        case 'backlog':
            return { ...selectionDocument, backlog: toggleIdInList(selectionDocument.backlog, selectionId) };
        case 'dlcs':
            return { ...selectionDocument, dlcs: toggleIdInList(selectionDocument.dlcs, selectionId) };
        case 'planning':
            return { ...selectionDocument, planning: toggleIdInList(selectionDocument.planning, selectionId) };
        default: {
            const unhandledCategory: never = category;
            return unhandledCategory;
        }
    }
}

export const isSelectionEmpty = (selectionDocument: SelectionDocument): boolean =>
    selectionDocument.games.length === 0 &&
    selectionDocument.backlog.length === 0 &&
    selectionDocument.dlcs.length === 0 &&
    selectionDocument.planning.length === 0;

/** Reports whether an imported selection contains at least one ID not saved personally. */
export const hasNewSelectionIds = (
    importedSelection: SelectionDocument,
    personalSelection: SelectionDocument
): boolean =>
    importedSelection.games.some(selectionId => !personalSelection.games.includes(selectionId)) ||
    importedSelection.backlog.some(selectionId => !personalSelection.backlog.includes(selectionId)) ||
    importedSelection.dlcs.some(selectionId => !personalSelection.dlcs.includes(selectionId)) ||
    importedSelection.planning.some(selectionId => !personalSelection.planning.includes(selectionId));
