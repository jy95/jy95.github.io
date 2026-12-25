'use client';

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

type SelectionState = ReturnType<typeof useSelectionDocument>;
type SelectionQuery = ReturnType<typeof useGetSelectionEntriesQuery>;

function getSelectedDocument(selectionState: SelectionState) {
    return selectionState.status === 'ready' ? selectionState.document : EMPTY_SELECTION;
}

function shouldLoadEntries(selectionState: SelectionState, document: ReturnType<typeof getSelectedDocument>) {
    return selectionState.status === 'ready' && !isSelectionEmpty(document);
}

function isSelectionLoading(
    selectionState: SelectionState,
    shouldLoad: boolean,
    hasCurrentEntries: boolean,
    query: SelectionQuery
) {
    if (selectionState.status === 'loading') return true;

    return shouldLoad && (
        query.isFetching
        || (!hasCurrentEntries && !query.isError)
    );
}

function isSharedSelection(selectionState: SelectionState) {
    return selectionState.status === 'error'
        || (selectionState.status === 'ready' && selectionState.shared);
}

function getSelectionBody(selectionState: SelectionState, query: SelectionQuery) {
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

    if (query.isError) return <QueryErrorState onRetry={query.refetch} />;
    if (selectionState.status !== 'ready') return null;

    return (
        <SelectionContent
            entries={query.currentData ?? []}
            document={selectionState.document}
            personal={selectionState.personal}
            shared={selectionState.shared}
            storageAvailable={selectionState.storageAvailable}
            invalid={selectionState.invalid}
        />
    );
}

export default function SelectionPage() {
    const commonTranslations = useTranslations('common');
    const selectionState = useSelectionDocument();
    const selectedDocument = getSelectedDocument(selectionState);
    const shouldLoad = shouldLoadEntries(selectionState, selectedDocument);

    // Empty and unresolved selections should not trigger a catalogue request.
    const selectionEntriesQuery = useGetSelectionEntriesQuery(selectedDocument, {
        skip: !shouldLoad,
    });

    // currentData belongs to the active query argument; data may still belong to the previous selection.
    const hasCurrentEntries = !shouldLoad || selectionEntriesQuery.currentData !== undefined;

    if (isSelectionLoading(selectionState, shouldLoad, hasCurrentEntries, selectionEntriesQuery)) {
        return <CircularProgress aria-label={commonTranslations('loading')} />;
    }

    return (
        <Stack spacing={2}>
            <SelectionHeader shared={isSharedSelection(selectionState)} />
            {getSelectionBody(selectionState, selectionEntriesQuery)}
        </Stack>
    );
}
