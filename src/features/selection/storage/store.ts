import { isSelectionDocument } from '@/domain/selection/validation';
import { emptySelection, mergeSelections, toggleSelectionId } from '@/domain/selection/operations';
import type { SelectionCategory, SelectionDocument, SelectionIdentifier } from '@/domain/selection/types';
import { readSelection, writeSelection, SELECTION_STORAGE_KEY } from './persistence';

export { SELECTION_STORAGE_KEY };

export type SelectionSnapshot = {
    document: SelectionDocument;
    hydrated: boolean;
    storageAvailable: boolean;
    invalid: boolean;
};

type SnapshotState = Omit<SelectionSnapshot, 'hydrated'>;

export const SERVER_SNAPSHOT: SelectionSnapshot = {
    document: emptySelection(),
    hydrated: false,
    storageAvailable: true,
    invalid: false,
};

let currentSnapshot = SERVER_SNAPSHOT;
const selectionSubscribers = new Set<() => void>();

function isSnapshotUnchanged(nextSnapshot: SnapshotState): boolean {
    return currentSnapshot.hydrated
        && currentSnapshot.storageAvailable === nextSnapshot.storageAvailable
        && currentSnapshot.invalid === nextSnapshot.invalid
        && currentSnapshot.document === nextSnapshot.document;
}

/** Publishes a new snapshot while keeping the document reference stable when its data is unchanged. */
function publishSnapshot(nextSnapshot: SnapshotState) {
    // Metadata changes alone must not make every selection consumer rerender.
    if (JSON.stringify(currentSnapshot.document) === JSON.stringify(nextSnapshot.document)) {
        nextSnapshot = { ...nextSnapshot, document: currentSnapshot.document };
    }

    if (isSnapshotUnchanged(nextSnapshot)) return;

    currentSnapshot = { ...nextSnapshot, hydrated: true };
    selectionSubscribers.forEach(subscriber => { subscriber(); });
}

/** Refreshes the in-memory snapshot from localStorage and reports whether it was readable. */
function refreshSelectionFromStorage(): boolean {
    const storageResult = readSelection();

    if (storageResult.ok) {
        publishSnapshot({
            document: storageResult.document,
            storageAvailable: true,
            invalid: storageResult.invalid,
        });
    } else {
        publishSnapshot({
            document: currentSnapshot.document,
            storageAvailable: false,
            invalid: currentSnapshot.invalid,
        });
    }

    return storageResult.ok;
}

function handleStorageChange(event: StorageEvent) {
    const affectsSelection = event.key === null || event.key === SELECTION_STORAGE_KEY;

    if (event.storageArea === window.localStorage && affectsSelection) {
        refreshSelectionFromStorage();
    }
}

export function subscribeSelection(subscriber: () => void) {
    selectionSubscribers.add(subscriber);

    if (selectionSubscribers.size === 1) {
        window.addEventListener('storage', handleStorageChange);
        refreshSelectionFromStorage();
    }

    return () => {
        selectionSubscribers.delete(subscriber);

        if (selectionSubscribers.size === 0) {
            window.removeEventListener('storage', handleStorageChange);
        }
    };
}

export const getSelectionSnapshot = () => currentSnapshot;

/**
 * Re-reads storage before every write so a tab does not overwrite a newer selection.
 * Invalid data can only be replaced by an explicit reset such as clearing the selection.
 */
function updateSelectionDocument(
    updateDocument: (currentDocument: SelectionDocument) => SelectionDocument,
    allowInvalidReset = false,
    expectedDocument?: SelectionDocument
): boolean {
    if (!refreshSelectionFromStorage()) return false;
    if (currentSnapshot.invalid && !allowInvalidReset) return false;

    // A lookup may finish after another tab or action has changed the selection.
    // In that case its missing IDs are stale evidence, so leave the newer document untouched.
    if (expectedDocument && currentSnapshot.document !== expectedDocument) return true;

    const updatedDocument = updateDocument(currentSnapshot.document);

    if (writeSelection(updatedDocument)) {
        publishSnapshot({
            document: updatedDocument,
            storageAvailable: true,
            invalid: false,
        });
        return true;
    }

    publishSnapshot({
        document: currentSnapshot.document,
        storageAvailable: false,
        invalid: false,
    });
    return false;
}

type SelectionCategoryItem = {
    id: string;
    category: SelectionCategory;
};

export const toggleSelection = ({ id, category }: SelectionCategoryItem) =>
    updateSelectionDocument(currentDocument => toggleSelectionId(currentDocument, category, id));

export const addSelection = (importedSelection: SelectionDocument) =>
    isSelectionDocument(importedSelection)
    && updateSelectionDocument(currentDocument => mergeSelections(currentDocument, importedSelection));

export const clearSelection = () => updateSelectionDocument(emptySelection, true);

type SelectionIdRemover = (
    selection: SelectionDocument,
    selectionId: string
) => SelectionDocument;

const selectionIdRemovers: readonly [SelectionCategory, SelectionIdRemover][] = [
    ['games', (selection, id) => ({ ...selection, games: selection.games.filter(currentId => currentId !== id) })],
    ['dlcs', (selection, id) => ({ ...selection, dlcs: selection.dlcs.filter(currentId => currentId !== id) })],
    ['planning', (selection, id) => ({ ...selection, planning: selection.planning.filter(currentId => currentId !== id) })],
    ['backlog', (selection, id) => ({ ...selection, backlog: selection.backlog.filter(currentId => currentId !== id) })],
];

function removeSelectionId(
    selection: SelectionDocument,
    category: SelectionCategory,
    selectionId: string
): SelectionDocument {
    const remover = selectionIdRemovers.find(([currentCategory]) => currentCategory === category);

    return remover ? remover[1](selection, selectionId) : selection;
}

/**
 * Removes missing IDs with one write, but only if the stored document is still the
 * exact document that was resolved against the catalogue.
 */
export const removeSelections = (
    items: readonly SelectionIdentifier[],
    expectedDocument: SelectionDocument
) => updateSelectionDocument(
    currentDocument => items.reduce(
        (selection, item) => removeSelectionId(selection, item.category, item.selectionId),
        currentDocument
    ),
    false,
    expectedDocument
);
