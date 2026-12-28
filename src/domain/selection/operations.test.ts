import { emptySelection, mergeSelections, toggleSelectionId, hasNewSelectionIds, isSelectionEmpty } from './operations';
import { isSelectionDocument } from './validation';
import type { SelectionCategory } from './types';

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
    expect(hasNewSelectionIds(personalSelection, personalSelection)).toBe(false);
    expect(isSelectionEmpty(emptySelection())).toBe(true);
    expect(isSelectionEmpty(personalSelection)).toBe(false);
});

it.each([
    { category: 'games' as const, original: { ...emptySelection(), games: ['same'] } },
    { category: 'backlog' as const, original: { ...emptySelection(), backlog: ['same'] } },
    { category: 'dlcs' as const, original: { ...emptySelection(), dlcs: ['same'] } },
    { category: 'planning' as const, original: { ...emptySelection(), planning: ['same'] } },
])('toggles an ID only in the $category category without mutating the document', ({ category, original }) => {
    const originalDocument = structuredClone(original);
    const selectionWithoutId = toggleSelectionId(original, category, 'same');

    expect(selectionWithoutId).toEqual(emptySelection());
    expect(toggleSelectionId(selectionWithoutId, category, 'same')).toEqual(original);
    expect(original).toEqual(originalDocument);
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


it('does not resolve prototype properties as selection categories', () => {
    const document = { ...emptySelection(), games: ['saved'] };
    const updated = toggleSelectionId(document, '__proto__' as SelectionCategory, 'polluted');

    expect(updated).toBe(document);
    expect(Object.getPrototypeOf(updated)).toBe(Object.prototype);
    expect(Object.prototype).not.toHaveProperty('polluted');
});
