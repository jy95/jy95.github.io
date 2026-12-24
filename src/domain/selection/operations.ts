import { SELECTION_CATEGORIES } from './categories';
import type { SelectionCategory, SelectionDocument } from './types';

export const unique = (ids: string[]): string[] => [...new Set(ids)];

export const buildSelection = (
  ids: (category: SelectionCategory) => string[]
): SelectionDocument => ({
  games: ids('games'),
  backlog: ids('backlog'),
  dlcs: ids('dlcs'),
  planning: ids('planning'),
});

export const emptySelection = (): SelectionDocument => buildSelection(() => []);

export const mergeSelections = (a: SelectionDocument, b: SelectionDocument): SelectionDocument => ({
  games: unique([...a.games, ...b.games]),
  backlog: unique([...a.backlog, ...b.backlog]),
  dlcs: unique([...a.dlcs, ...b.dlcs]),
  planning: unique([...a.planning, ...b.planning]),
});

const toggle = (ids: string[], id: string): string[] =>
  ids.includes(id) ? ids.filter(value => value !== id) : [...ids, id];

export function toggleId(
  document: SelectionDocument,
  category: SelectionCategory,
  id: string
): SelectionDocument {
  switch (category) {
    case 'games':
      return { ...document, games: toggle(document.games, id) };
    case 'backlog':
      return { ...document, backlog: toggle(document.backlog, id) };
    case 'dlcs':
      return { ...document, dlcs: toggle(document.dlcs, id) };
    case 'planning':
      return { ...document, planning: toggle(document.planning, id) };
  }
}

export const isEmpty = (document: SelectionDocument): boolean =>
  document.games.length === 0 &&
  document.backlog.length === 0 &&
  document.dlcs.length === 0 &&
  document.planning.length === 0;

export const hasNewIds = (incoming: SelectionDocument, personal: SelectionDocument): boolean =>
  incoming.games.some(id => !personal.games.includes(id)) ||
  incoming.backlog.some(id => !personal.backlog.includes(id)) ||
  incoming.dlcs.some(id => !personal.dlcs.includes(id)) ||
  incoming.planning.some(id => !personal.planning.includes(id));
