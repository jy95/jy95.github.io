import { useMemo, useState } from 'react';
import { resolveSelection } from '@/domain/selection/resolution';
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

    const displayedEntries = useMemo<SelectionEntry[]>(() => [
        ...resolvedSelection.entries,
        ...resolvedSelection.missing.map(({ category, selectionId }) => ({
            source: 'missing' as const,
            category,
            selectionId,
        })),
    ], [resolvedSelection]);

    return (
        <>
            <SelectionNotices
                storageAvailable={isStorageAvailable}
                invalid={hasInvalidSelection}
                count={displayedEntries.length}
                shared={isSharedSelection}
            />

            <SelectionActions
                invalid={hasInvalidSelection}
                shared={isSharedSelection}
                document={selectionDocument}
                personal={personalSelection}
            />

            <SelectionGrid
                entries={displayedEntries}
                shared={isSharedSelection}
                onDetail={setSelectedDetail}
            />

            <SelectionDetail
                detail={selectedDetail}
                shared={isSharedSelection}
                onClose={() => setSelectedDetail(null)}
            />
        </>
    );
}
