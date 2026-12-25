import type { BacklogEntry, PlanningEntry } from '@/domain/games/details';
import type { CardGame } from '@/domain/games/types';
import type { SelectionCategory } from './categories';

export type { SelectionCategory, SelectionKind } from './categories';
export type SelectionDocument = Record<SelectionCategory, string[]>;
export type SelectionIdentifier = { category: SelectionCategory; selectionId: string };

/** Data stored in each static selection JSON file, keyed by its category. */
export type SelectionFileData = {
    games: CardGame;
    dlcs: CardGame;
    backlog: BacklogEntry;
    planning: PlanningEntry;
};

export type SelectionGameEntry =
    | { source: 'published'; category: 'games' | 'dlcs'; selectionId: string; game: CardGame }
    | { source: 'planning'; category: 'planning'; selectionId: string; game: PlanningEntry }
    | { source: 'backlog'; category: 'backlog'; selectionId: string; game: BacklogEntry };

/** An unavailable identifier remains visible so it can be removed explicitly. */
export type MissingSelectionEntry = {
    source: 'missing';
    category: SelectionCategory;
    selectionId: string;
};

export type SelectionEntry = SelectionGameEntry | MissingSelectionEntry;
