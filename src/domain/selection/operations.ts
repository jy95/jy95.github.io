import { SELECTION_CATEGORIES } from './categories';
import type { SelectionCategory, SelectionDocument } from './types';

export const unique = (ids: string[]): string[] => [...new Set(ids)];

export const buildSelection = (
  ids: (category: SelectionCategory) => string[]
): SelectionDocument =>
  Object.fromEntries(
    SELECTION_CATEGORIES.map(category => [category, ids(category)])
  ) as SelectionDocument;

export const emptySelection = (): SelectionDocument => buildSelection(() => []);

export const mergeSelections = (a: SelectionDocument, b: SelectionDocument): SelectionDocument =>
  buildSelection(category => unique([...a[category], ...b[category]]));

export function toggleId(
  document: SelectionDocument,
  category: SelectionCategory,
  id: string
): SelectionDocument {
  const ids = document[category];
  return {
    ...document,
    [category]: ids.includes(id) ? ids.filter(value => value !== id) : [...ids, id],
  };
}

export const isEmpty = (document: SelectionDocument): boolean =>
  SELECTION_CATEGORIES.every(category => document[category].length === 0);

export const hasNewIds = (incoming: SelectionDocument, personal: SelectionDocument): boolean =>
  SELECTION_CATEGORIES.some(category =>
    incoming[category].some(id => !personal[category].includes(id))
  );
