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
    const [detail, setDetail] = useState<SelectionEntry | null>(null);

    const resolved = useMemo(
        () => resolveSelection(entries, document),
        [entries, document]
    );

    useEffect(() => {
        if (!shared && storageAvailable && resolved.missing.length > 0) {
            removeSelections(resolved.missing);
        }
    }, [resolved.missing, shared, storageAvailable]);

    return (
        <>
            <SelectionNotices
                storageAvailable={storageAvailable}
                invalid={invalid}
                count={resolved.entries.length}
                shared={shared}
            />

            <SelectionActions
                invalid={invalid}
                shared={shared}
                document={document}
                personal={personal}
            />

            <SelectionGrid
                entries={resolved.entries}
                shared={shared}
                onDetail={setDetail}
            />

            <SelectionDetail
                detail={detail}
                shared={shared}
                onClose={() => setDetail(null)}
            />
        </>
    );
}
