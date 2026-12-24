'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';

import QueryErrorState from '@/components/common/QueryErrorState';
import { emptySelection, isSelectionEmpty } from '@/domain/selection/operations';
import { useGetSelectionEntriesQuery } from '@/redux/services/selectionAPI';
import { SelectionHeader } from './page/SelectionHeader';
import { SelectionContent } from './page/SelectionContent';
import { SelectionNotices } from './page/SelectionNotices';
import { useSelectionDocument } from './page/useSelectionDocument';

const EMPTY_SELECTION = emptySelection();

export default function SelectionPage() {
    const commonTranslations = useTranslations('common');
    const selectionState = useSelectionDocument();

    const selectedDocument = selectionState.status === 'ready'
        ? selectionState.document
        : EMPTY_SELECTION;
    const hasSelectedEntries = !isSelectionEmpty(selectedDocument);

    // Empty and unresolved selections should not trigger a catalogue request.
    const shouldLoadEntries = selectionState.status === 'ready' && hasSelectedEntries;
    const selectionEntriesQuery = useGetSelectionEntriesQuery(selectedDocument, {
        skip: !shouldLoadEntries,
    });

    // currentData belongs to the active query argument; data may still belong to the previous selection.
    const hasCurrentSelectionEntries = !shouldLoadEntries
        || selectionEntriesQuery.currentData !== undefined;

    if (
        selectionState.status === 'loading'
        || (shouldLoadEntries && (
            selectionEntriesQuery.isFetching
            || (!hasCurrentSelectionEntries && !selectionEntriesQuery.isError)
        ))
    ) {
        return <CircularProgress aria-label={commonTranslations('loading')} />;
    }

    let selectionBody: ReactNode;
    const isSharedSelection = selectionState.status === 'error'
        || (selectionState.status === 'ready' && selectionState.shared);

    if (selectionState.status === 'error') {
        selectionBody = (
            <SelectionNotices
                storageAvailable={selectionState.storageAvailable}
                invalid
                count={0}
                shared
            />
        );
    } else if (selectionEntriesQuery.isError) {
        selectionBody = <QueryErrorState onRetry={selectionEntriesQuery.refetch} />;
    } else {
        selectionBody = (
            <SelectionContent
                entries={selectionEntriesQuery.currentData ?? []}
                lookupComplete={
                    hasCurrentSelectionEntries
                }
                document={selectionState.document}
                personal={selectionState.personal}
                shared={selectionState.shared}
                storageAvailable={selectionState.storageAvailable}
                invalid={selectionState.invalid}
            />
        );
    }

    return (
        <Stack spacing={2}>
            <SelectionHeader shared={isSharedSelection} />
            {selectionBody}
        </Stack>
    );
}
