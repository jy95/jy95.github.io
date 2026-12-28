import { emptySelection } from '@/domain/selection/operations';
import type { SelectionCategory } from '@/domain/selection/types';
import * as initialStore from './store';

let store: typeof initialStore;
let unsubscribe: (() => void) | undefined;
beforeEach(async () => {
    vi.resetModules();
    localStorage.clear();
    store = await import('./store');
});
afterEach(() => { unsubscribe?.(); unsubscribe = undefined; vi.restoreAllMocks(); localStorage.clear(); });

it('reloads persisted identifiers and merges into a non-empty document per category', async () => {
    store.addSelection({ ...emptySelection(), games: ['saved', 'same'], planning: ['same'] });
    const incoming = { ...emptySelection(), games: ['same', 'missing', 'missing'], backlog: ['same', 'ghost'] };
    expect(store.addSelection(incoming)).toBe(true);
    const expected = { ...emptySelection(), games: ['saved', 'same', 'missing'], planning: ['same'], backlog: ['same', 'ghost'] };
    vi.resetModules();
    store = await import('./store');
    unsubscribe = store.subscribeSelection(vi.fn());
    expect(store.getSelectionSnapshot().document).toEqual(expected);
    expect(JSON.parse(localStorage.getItem(store.SELECTION_STORAGE_KEY)!)).toEqual(expected);
});

it('distinguishes absent storage from invalid data and requires explicit reset', () => {
    unsubscribe = store.subscribeSelection(vi.fn());
    expect(store.getSelectionSnapshot().invalid).toBe(false);
    for (const raw of ['broken', '{}', JSON.stringify({ ...emptySelection(), games: [1] })]) {
        localStorage.setItem(store.SELECTION_STORAGE_KEY, raw);
        expect(store.toggleSelection({ category: 'games', id: 'new' })).toBe(false);
        expect(store.addSelection(emptySelection())).toBe(false);
        expect(store.getSelectionSnapshot().invalid).toBe(true);
        expect(localStorage.getItem(store.SELECTION_STORAGE_KEY)).toBe(raw);
    }
    expect(store.clearSelection()).toBe(true);
    expect(store.getSelectionSnapshot().invalid).toBe(false);
});

it('keeps snapshot references stable across unchanged reads and mutations', () => {
    store.addSelection({ ...emptySelection(), games: ['missing'] });
    const saved = store.getSelectionSnapshot();
    const listener = vi.fn();
    unsubscribe = store.subscribeSelection(listener);
    expect(store.getSelectionSnapshot()).toBe(saved);
    expect(store.addSelection({ ...emptySelection(), games: ['missing'] })).toBe(true);
    window.dispatchEvent(new StorageEvent('storage', { key: store.SELECTION_STORAGE_KEY, storageArea: localStorage }));
    expect(store.getSelectionSnapshot()).toBe(saved);
    expect(listener).not.toHaveBeenCalled();
});

it.each(['getItem', 'setItem'] as const)('reports %s failures without publishing the attempted mutation', method => {
    store.addSelection({ ...emptySelection(), games: ['saved'] });
    vi.spyOn(Storage.prototype, method).mockImplementation(() => { throw new Error('blocked'); });
    expect(store.toggleSelection({ category: 'games', id: 'new' })).toBe(false);
    expect(store.getSelectionSnapshot()).toMatchObject({ storageAvailable: false, document: { games: ['saved'] } });
});

it('synchronizes supported storage events and ignores unrelated storage', () => {
    const listener = vi.fn();
    unsubscribe = store.subscribeSelection(listener);
    const saved = { ...emptySelection(), games: ['missing'] };
    localStorage.setItem(store.SELECTION_STORAGE_KEY, JSON.stringify(saved));
    window.dispatchEvent(new StorageEvent('storage', { key: 'other', storageArea: localStorage }));
    expect(store.getSelectionSnapshot().document).toEqual(emptySelection());
    window.dispatchEvent(new StorageEvent('storage', { key: store.SELECTION_STORAGE_KEY, storageArea: sessionStorage }));
    expect(store.getSelectionSnapshot().document).toEqual(emptySelection());
    window.dispatchEvent(new StorageEvent('storage', { key: store.SELECTION_STORAGE_KEY, storageArea: localStorage }));
    expect(store.getSelectionSnapshot().document).toEqual(saved);
    localStorage.clear();
    window.dispatchEvent(new StorageEvent('storage', { key: null, storageArea: localStorage }));
    expect(store.getSelectionSnapshot().document).toEqual(emptySelection());
    unsubscribe(); unsubscribe = undefined;
    listener.mockClear();
    window.dispatchEvent(new StorageEvent('storage', { key: null, storageArea: localStorage }));
    expect(listener).not.toHaveBeenCalled();
});

it('batches missing pairs against latest storage while preserving categories and new entries', () => {
    store.addSelection({ ...emptySelection(), games: ['ghost'], dlcs: ['ghost'] });
    localStorage.setItem(store.SELECTION_STORAGE_KEY, JSON.stringify({
        ...emptySelection(),
        games: ['ghost', 'new'],
        dlcs: ['ghost', 'keep'],
        backlog: ['missing', 'saved'],
        planning: ['missing', 'saved-plan'],
    }));
    unsubscribe = store.subscribeSelection(vi.fn());
    const documentBeingResolved = store.getSelectionSnapshot().document;

    expect(store.removeSelections([
        { category: 'games', selectionId: 'ghost' },
        { category: 'games', selectionId: 'ghost' },
        { category: 'dlcs', selectionId: 'ghost' },
        { category: 'backlog', selectionId: 'missing' },
        { category: 'planning', selectionId: 'missing' },
    ], documentBeingResolved)).toBe(true);
    const expected = {
        ...emptySelection(),
        games: ['new'],
        dlcs: ['keep'],
        backlog: ['saved'],
        planning: ['saved-plan'],
    };
    expect(store.getSelectionSnapshot().document).toEqual(expected);
    expect(JSON.parse(localStorage.getItem(store.SELECTION_STORAGE_KEY)!)).toEqual(expected);
    expect(store.removeSelections(
        [{ category: 'games', selectionId: 'ghost' }, { category: 'backlog', selectionId: 'missing' }],
        store.getSelectionSnapshot().document
    )).toBe(true);
    expect(store.getSelectionSnapshot().document).toEqual(expected);
});


it('does not apply missing-ID cleanup after the personal selection changes', () => {
    store.addSelection({ ...emptySelection(), games: ['ghost', 'saved'] });
    const documentUsedForLookup = store.getSelectionSnapshot().document;

    // Simulate another user action (or another tab) updating storage while the lookup is pending.
    expect(store.addSelection({ ...emptySelection(), games: ['new'] })).toBe(true);
    const latestDocument = { ...emptySelection(), games: ['ghost', 'saved', 'new'] };
    expect(store.getSelectionSnapshot().document).toEqual(latestDocument);

    expect(
        store.removeSelections(
            [{ category: 'games', selectionId: 'ghost' }],
            documentUsedForLookup
        )
    ).toBe(true);

    expect(store.getSelectionSnapshot().document).toEqual(latestDocument);
    expect(JSON.parse(localStorage.getItem(store.SELECTION_STORAGE_KEY)!)).toEqual(latestDocument);
});

it('keeps snapshots stable for empty or already removed missing pairs', () => {
    store.addSelection({ ...emptySelection(), games: ['saved'] });
    const saved = store.getSelectionSnapshot();
    const listener = vi.fn();
    unsubscribe = store.subscribeSelection(listener);
    const documentBeingResolved = store.getSelectionSnapshot().document;
    expect(store.removeSelections([], documentBeingResolved)).toBe(true);
    expect(store.removeSelections(
        [{ category: 'games', selectionId: 'gone' }],
        documentBeingResolved
    )).toBe(true);
    expect(store.getSelectionSnapshot()).toBe(saved);
    expect(listener).not.toHaveBeenCalled();
    expect(store.getSelectionSnapshot().document.games).toEqual(['saved']);
});

it.each(['getItem', 'setItem'] as const)('preserves stored data when batch cleanup %s fails', method => {
    const document = { ...emptySelection(), games: ['ghost', 'saved'] };
    store.addSelection(document);
    const documentBeingResolved = store.getSelectionSnapshot().document;
    vi.spyOn(Storage.prototype, method).mockImplementation(() => { throw new Error('blocked'); });
    expect(store.removeSelections([{ category: 'games', selectionId: 'ghost' }], documentBeingResolved)).toBe(false);
    expect(store.getSelectionSnapshot()).toMatchObject({ document, storageAvailable: false });
});

it('does not overwrite invalid data during batch cleanup', () => {
    localStorage.setItem(store.SELECTION_STORAGE_KEY, '{}');
    unsubscribe = store.subscribeSelection(vi.fn());
    const documentBeingResolved = store.getSelectionSnapshot().document;
    const write = vi.spyOn(Storage.prototype, 'setItem');
    expect(store.removeSelections([{ category: 'games', selectionId: 'ghost' }], documentBeingResolved)).toBe(false);
    expect(write).not.toHaveBeenCalled();
    expect(localStorage.getItem(store.SELECTION_STORAGE_KEY)).toBe('{}');
});

it('preserves document identity across successful reads and repeated failed writes', () => {
    const document = { ...emptySelection(), games: ['ghost', 'saved'] };
    store.addSelection(document);
    const saved = store.getSelectionSnapshot().document;
    const listener = vi.fn();
    unsubscribe = store.subscribeSelection(listener);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });

    for (let attempt = 0; attempt < 3; attempt++) {
        expect(store.removeSelections([{ category: 'games', selectionId: 'ghost' }], saved)).toBe(false);
        expect(store.getSelectionSnapshot().document).toBe(saved);
        expect(store.getSelectionSnapshot().storageAvailable).toBe(false);
    }
    expect(listener).toHaveBeenCalledTimes(5);
    expect(JSON.parse(localStorage.getItem(store.SELECTION_STORAGE_KEY)!)).toEqual(document);
});

it('publishes new document references for changed storage and successful mutations', () => {
    store.addSelection({ ...emptySelection(), games: ['saved'] });
    const saved = store.getSelectionSnapshot().document;
    const listener = vi.fn();
    unsubscribe = store.subscribeSelection(listener);
    const updated = { ...emptySelection(), games: ['saved', 'new'] };
    localStorage.setItem(store.SELECTION_STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new StorageEvent('storage', { key: store.SELECTION_STORAGE_KEY, storageArea: localStorage }));
    const loaded = store.getSelectionSnapshot().document;
    expect(loaded).toEqual(updated);
    expect(loaded).not.toBe(saved);
    expect(listener).toHaveBeenCalledTimes(1);

    expect(store.toggleSelection({ category: 'games', id: 'new' })).toBe(true);
    expect(store.getSelectionSnapshot().document).toEqual(saved);
    expect(store.getSelectionSnapshot().document).not.toBe(loaded);
    expect(listener).toHaveBeenCalledTimes(2);
});

it('preserves empty document identity when invalid metadata changes', () => {
    unsubscribe = store.subscribeSelection(vi.fn());
    const document = store.getSelectionSnapshot().document;
    localStorage.setItem(store.SELECTION_STORAGE_KEY, '{}');
    window.dispatchEvent(new StorageEvent('storage', { key: store.SELECTION_STORAGE_KEY, storageArea: localStorage }));
    expect(store.getSelectionSnapshot().invalid).toBe(true);
    expect(store.getSelectionSnapshot().document).toBe(document);
    localStorage.removeItem(store.SELECTION_STORAGE_KEY);
    window.dispatchEvent(new StorageEvent('storage', { key: store.SELECTION_STORAGE_KEY, storageArea: localStorage }));
    expect(store.getSelectionSnapshot().invalid).toBe(false);
    expect(store.getSelectionSnapshot().document).toBe(document);
});


it('ignores prototype properties when removing selections', () => {
    store.addSelection({ ...emptySelection(), games: ['saved'] });
    const expectedDocument = store.getSelectionSnapshot().document;

    expect(store.removeSelections([
        { category: '__proto__' as SelectionCategory, selectionId: 'saved' },
    ], expectedDocument)).toBe(true);
    expect(store.getSelectionSnapshot().document.games).toEqual(['saved']);
    expect(Object.prototype).not.toHaveProperty('saved');
});
