import { SELECTION_CATEGORIES } from './categories';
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

type SelectionToggle = (document: SelectionDocument, selectionId: string) => SelectionDocument;

const SELECTION_TOGGLE_HANDLERS = {
    games: ['games', (document: SelectionDocument, id: string) => ({ ...document, games: toggleIdInList(document.games, id) })],
    backlog: ['backlog', (document: SelectionDocument, id: string) => ({ ...document, backlog: toggleIdInList(document.backlog, id) })],
    dlcs: ['dlcs', (document: SelectionDocument, id: string) => ({ ...document, dlcs: toggleIdInList(document.dlcs, id) })],
    planning: ['planning', (document: SelectionDocument, id: string) => ({ ...document, planning: toggleIdInList(document.planning, id) })],
} satisfies { [K in SelectionCategory]: readonly [K, SelectionToggle] };

const SELECTION_TOGGLES = new Map<SelectionCategory, SelectionToggle>(
    Object.values(SELECTION_TOGGLE_HANDLERS)
);

/** Toggles one ID in one category without mutating the original selection document. */
export function toggleSelectionId(
    selectionDocument: SelectionDocument,
    category: SelectionCategory,
    selectionId: string
): SelectionDocument {
    return SELECTION_TOGGLES.get(category)?.(selectionDocument, selectionId) ?? selectionDocument;
}

export const isSelectionEmpty = (selectionDocument: SelectionDocument): boolean =>
    Object.values(selectionDocument).every(selectionIds => selectionIds.length === 0);

function hasNewIds(importedIds: string[], personalIds: string[]): boolean {
    const personalIdsSet = new Set(personalIds);
    return importedIds.some(selectionId => !personalIdsSet.has(selectionId));
}

/** Reports whether an imported selection contains at least one ID not saved personally. */
export const hasNewSelectionIds = (
    importedSelection: SelectionDocument,
    personalSelection: SelectionDocument
): boolean =>
    hasNewIds(importedSelection.games, personalSelection.games) ||
    hasNewIds(importedSelection.backlog, personalSelection.backlog) ||
    hasNewIds(importedSelection.dlcs, personalSelection.dlcs) ||
    hasNewIds(importedSelection.planning, personalSelection.planning);
