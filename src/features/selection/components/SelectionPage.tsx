'use client';

import { useTranslations } from 'next-intl';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import QueryErrorState from '@/components/common/QueryErrorState';
import { isEmpty, emptySelection } from '@/domain/selection/operations';
import { useGetSelectionEntriesQuery } from '@/redux/services/selectionAPI';
import { SelectionHeader } from './page/SelectionHeader';
import { SelectionContent } from './page/SelectionContent';
import { SelectionNotices } from './page/SelectionNotices';
import { useSelectionDocument } from './page/useSelectionDocument';

const EMPTY_SELECTION = emptySelection();

export default function SelectionPage() {
    const common = useTranslations('common');
    const selection = useSelectionDocument();
    const document = selection.status === 'ready' ? selection.document : EMPTY_SELECTION;
    const hasEntries = !isEmpty(document);
    const entriesQuery = useGetSelectionEntriesQuery(document, {
        skip: selection.status !== 'ready' || !hasEntries,
    });

    if (selection.status === 'loading' || (hasEntries && entriesQuery.isLoading)) {
        return <CircularProgress aria-label={common('loading')} />;
    }

    return (
        <Stack spacing={2}>
            <SelectionHeader shared={selection.shared} />
            {selection.status === 'error' ? (
                <SelectionNotices
                    storageAvailable={selection.storageAvailable}
                    invalid
                    count={0}
                    shared
                />
            ) : entriesQuery.isError ? (
                <QueryErrorState onRetry={entriesQuery.refetch} />
            ) : (
                <SelectionContent
                    entries={entriesQuery.currentData ?? []}
                    document={selection.document}
                    personal={selection.personal}
                    shared={selection.shared}
                    storageAvailable={selection.storageAvailable}
                    invalid={selection.invalid}
                />
            )}
        </Stack>
    );
}
