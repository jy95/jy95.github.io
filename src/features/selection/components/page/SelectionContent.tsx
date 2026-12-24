import { useEffect, useMemo, useState } from 'react';
import { resolveSelection } from '@/domain/selection/resolution';
import { removeSelections } from '@/features/selection/storage/store';
import { SelectionActions } from '../actions/SelectionActions';
import { SelectionGrid } from '../grid/SelectionGrid';
import { SelectionNotices } from './SelectionNotices';
import { SelectionDetail } from './SelectionDetail';
import type { SelectionDocument, SelectionEntry } from '@/domain/selection/types';

type SelectionContentProps = {
    entries: SelectionEntry[];
    lookupComplete: boolean;
    document: SelectionDocument;
    personal: SelectionDocument;
    shared: boolean;
    storageAvailable: boolean;
    invalid: boolean;
};

export function SelectionContent({
    entries: selectionEntries,
    lookupComplete: isSelectionLookupComplete,
    document: selectionDocument,
    personal: personalSelection,
    shared: isSharedSelection,
    storageAvailable: isStorageAvailable,
    invalid: hasInvalidSelection,
}: SelectionContentProps) {
    const [selectedDetail, setSelectedDetail] = useState<SelectionEntry | null>(null);

    const resolvedSelection = useMemo(
        () => resolveSelection(selectionEntries, selectionDocument),
        [selectionEntries, selectionDocument]
    );

    useEffect(() => {
        // Only repair personal selections; opening someone else's shared URL must not change storage.
        // Wait for the active document's lookup, and skip cleanup if storage or document state changed.
        if (
            isSelectionLookupComplete
            && !isSharedSelection
            && isStorageAvailable
            && resolvedSelection.missing.length > 0
        ) {
            removeSelections(resolvedSelection.missing, selectionDocument);
        }
    }, [resolvedSelection.missing, selectionDocument, isSelectionLookupComplete, isSharedSelection, isStorageAvailable]);

    function closeSelectedDetail() {
        setSelectedDetail(null);
    }

    return (
        <>
            <SelectionNotices
                storageAvailable={isStorageAvailable}
                invalid={hasInvalidSelection}
                count={resolvedSelection.entries.length}
                shared={isSharedSelection}
            />

            <SelectionActions
                invalid={hasInvalidSelection}
                shared={isSharedSelection}
                document={selectionDocument}
                personal={personalSelection}
            />

            <SelectionGrid
                entries={resolvedSelection.entries}
                shared={isSharedSelection}
                onDetail={setSelectedDetail}
            />

            <SelectionDetail
                detail={selectedDetail}
                shared={isSharedSelection}
                onClose={closeSelectedDetail}
            />
        </>
    );
}
