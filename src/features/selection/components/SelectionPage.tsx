'use client';

import { useTranslations } from 'next-intl';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';

import QueryErrorState from '@/components/common/QueryErrorState';
import { isSelectionEmpty } from '@/domain/selection/operations';
import { useGetSelectionEntriesQuery } from '@/redux/services/selectionAPI';
import { SelectionHeader } from './page/SelectionHeader';
import { SelectionContent } from './page/SelectionContent';
import { SelectionNotices } from './page/SelectionNotices';
import { useSelectionDocument } from './page/useSelectionDocument';

export default function SelectionPage() {
    const commonTranslations = useTranslations('common');
    const selectionState = useSelectionDocument();
    const selectedDocument = selectionState.document;
    const shouldLoadEntries = !isSelectionEmpty(selectedDocument);

    // Empty and unresolved selections should not trigger a catalogue request.
    const selectionEntriesQuery = useGetSelectionEntriesQuery(selectedDocument, {
        skip: !shouldLoadEntries,
    });

    // currentData belongs to the active query argument; data may still belong to the previous selection.
    if (
        selectionState.status === 'loading'
        || (shouldLoadEntries && (
            selectionEntriesQuery.isFetching
            || (
                selectionEntriesQuery.currentData === undefined
                && !selectionEntriesQuery.isError
            )
        ))
    ) {
        return <CircularProgress aria-label={commonTranslations('loading')} />;
    }

    const selectionBody = selectionState.status === 'error'
        ? (
            <SelectionNotices
                storageAvailable={selectionState.storageAvailable}
                invalid
                count={0}
                shared
            />
        )
        : selectionEntriesQuery.isError
            ? <QueryErrorState onRetry={selectionEntriesQuery.refetch} />
            : (
                <SelectionContent
                    entries={selectionEntriesQuery.currentData ?? []}
                    document={selectionState.document}
                    personal={selectionState.personal}
                    shared={selectionState.shared}
                    storageAvailable={selectionState.storageAvailable}
                    invalid={selectionState.invalid}
                />
            );

    return (
        <Stack spacing={2}>
            <SelectionHeader shared={selectionState.shared} />
            {selectionBody}
        </Stack>
    );
}
