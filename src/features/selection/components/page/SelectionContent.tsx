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
    document: SelectionDocument;
    personal: SelectionDocument;
    shared: boolean;
    storageAvailable: boolean;
    invalid: boolean;
};

export function SelectionContent({
    entries,
    document,
    personal,
    shared,
    storageAvailable,
    invalid,
}: SelectionContentProps) {
    const [selectedDetail, setSelectedDetail] = useState<SelectionEntry | null>(null);

    const resolvedSelection = useMemo(
        () => resolveSelection(entries, document),
        [entries, document]
    );

    useEffect(() => {
        // Only repair personal selections; opening someone else's shared URL must not change storage.
        // Wait until storage is accessible, and skip the write entirely when nothing is missing.
        if (!shared && storageAvailable && resolvedSelection.missing.length > 0) {
            removeSelections(resolvedSelection.missing);
        }
    }, [resolvedSelection.missing, shared, storageAvailable]);

    function closeSelectedDetail() {
        setSelectedDetail(null);
    }

    return (
        <>
            <SelectionNotices
                storageAvailable={storageAvailable}
                invalid={invalid}
                count={resolvedSelection.entries.length}
                shared={shared}
            />

            <SelectionActions
                invalid={invalid}
                shared={shared}
                document={document}
                personal={personal}
            />

            <SelectionGrid
                entries={resolvedSelection.entries}
                shared={shared}
                onDetail={setSelectedDetail}
            />

            <SelectionDetail
                detail={selectedDetail}
                shared={shared}
                onClose={closeSelectedDetail}
            />
        </>
    );
}
