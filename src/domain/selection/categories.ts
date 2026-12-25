/** The canonical order and set of keys used by every selection document. */
export const SELECTION_CATEGORIES = ['games', 'backlog', 'dlcs', 'planning'] as const;

export type SelectionCategory = typeof SELECTION_CATEGORIES[number];
export type SelectionKind = 'all' | SelectionCategory;

export function isSelectionCategory(value: unknown): value is SelectionCategory {
    return typeof value === 'string' && SELECTION_CATEGORIES.includes(value as SelectionCategory);
}

export function isSelectionKind(value: unknown): value is SelectionKind {
    return value === 'all' || isSelectionCategory(value);
}
