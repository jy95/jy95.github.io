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

type SelectionState = Exclude<ReturnType<typeof useSelectionDocument>, { status: 'loading' }>;
type SelectionEntriesQuery = ReturnType<typeof useGetSelectionEntriesQuery>;

function SelectionBody({
    selectionState,
    entriesQuery,
}: {
    selectionState: SelectionState;
    entriesQuery: SelectionEntriesQuery;
}) {
    if (selectionState.status === 'error') {
        return (
            <SelectionNotices
                storageAvailable={selectionState.storageAvailable}
                invalid
                count={0}
                shared
            />
        );
    }

    if (entriesQuery.isError) {
        return <QueryErrorState onRetry={entriesQuery.refetch} />;
    }

    return (
        <SelectionContent
            entries={entriesQuery.currentData ?? []}
            document={selectionState.document}
            personal={selectionState.personal}
            shared={selectionState.shared}
            storageAvailable={selectionState.storageAvailable}
            invalid={selectionState.invalid}
        />
    );
}

function isSelectionEntriesLoading(
    shouldLoadEntries: boolean,
    entriesQuery: SelectionEntriesQuery,
): boolean {
    return shouldLoadEntries && (
        entriesQuery.isFetching
        || (
            entriesQuery.currentData === undefined
            && !entriesQuery.isError
        )
    );
}

export default function SelectionPage() {
    const commonTranslations = useTranslations('common');
    const selectionState = useSelectionDocument();
    const selectedDocument = selectionState.status === 'ready'
        ? selectionState.document
        : EMPTY_SELECTION;
    const shouldLoadEntries = selectionState.status === 'ready'
        && !isSelectionEmpty(selectedDocument);

    // Empty and unresolved selections should not trigger a catalogue request.
    const selectionEntriesQuery = useGetSelectionEntriesQuery(selectedDocument, {
        skip: !shouldLoadEntries,
    });

    // currentData belongs to the active query argument; data may still belong to the previous selection.
    if (
        selectionState.status === 'loading'
        || isSelectionEntriesLoading(shouldLoadEntries, selectionEntriesQuery)
    ) {
        return <CircularProgress aria-label={commonTranslations('loading')} />;
    }

    const isSharedSelection = selectionState.status === 'error'
        || selectionState.shared;

    return (
        <Stack spacing={2}>
            <SelectionHeader shared={isSharedSelection} />
            <SelectionBody selectionState={selectionState} entriesQuery={selectionEntriesQuery} />
        </Stack>
    );
}
