import { isSelectionCategory, SELECTION_CATEGORIES } from './categories';
import type { SelectionDocument } from './types';

const isStringArray = (value: unknown) =>
    Array.isArray(value) && value.every((id: unknown) => typeof id === 'string');

export function isSelectionDocument(value: unknown): value is SelectionDocument {
    if (typeof value !== 'object' || value === null) return false;

    const keys = Object.keys(value);
    const firstCheck = keys.length === SELECTION_CATEGORIES.length;
    const secondCheck = keys.every(isSelectionCategory);
    const thirdCheck = Object.values(value).every(isStringArray);

    return [
        firstCheck,
        secondCheck,
        thirdCheck
    ].every(Boolean);
}
