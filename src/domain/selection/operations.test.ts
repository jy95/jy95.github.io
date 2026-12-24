import { emptySelection, mergeSelections, toggleSelectionId, hasNewSelectionIds, isSelectionEmpty } from './operations';
import { isSelectionDocument } from './validation';

it('merges personal and imported IDs without duplicates or mutations', () => {
    const personalSelection = { ...emptySelection(), games: ['same', 'saved'] };
    const importedSelection = {
        ...emptySelection(),
        games: ['same', 'new', 'new'],
        backlog: ['same', 'missing'],
    };
    const originalDocuments = structuredClone([personalSelection, importedSelection]);

    expect(mergeSelections(personalSelection, importedSelection)).toEqual({
        ...emptySelection(),
        games: ['same', 'saved', 'new'],
        backlog: ['same', 'missing'],
    });
    expect([personalSelection, importedSelection]).toEqual(originalDocuments);
    expect(hasNewSelectionIds(importedSelection, personalSelection)).toBe(true);
    expect(isSelectionEmpty(emptySelection())).toBe(true);
});

it('toggles IDs in a single category without mutating the document', () => {
    const originalSelection = { ...emptySelection(), games: ['same'], backlog: ['same'] };
    const originalDocument = structuredClone(originalSelection);

    expect(toggleSelectionId(originalSelection, 'games', 'same')).toEqual({
        ...originalSelection,
        games: [],
    });

    const selectionWithNewId = toggleSelectionId(originalSelection, 'games', 'new');
    expect(selectionWithNewId.games).toEqual(['same', 'new']);
    expect(toggleSelectionId(selectionWithNewId, 'games', 'new')).toEqual(originalSelection);
    expect(originalSelection).toEqual(originalDocument);
});

it.each([
    null,
    [],
    {},
    { games: [] },
    { ...emptySelection(), games: [1] },
    { ...emptySelection(), extra: [] },
    { ...emptySelection(), dlcs: 'bad' },
])('rejects invalid selection documents: %j', value => {
    expect(isSelectionDocument(value)).toBe(false);
});

it('accepts a complete document containing IDs that are not in the catalogue', () => {
    expect(isSelectionDocument({ ...emptySelection(), games: ['missing'] })).toBe(true);
});
