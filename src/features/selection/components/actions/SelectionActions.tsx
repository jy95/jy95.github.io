'use client';

import Stack from '@mui/material/Stack';
import { isSelectionEmpty } from '@/domain/selection/operations';
import type { SelectionDocument } from '@/domain/selection/types';
import { ClearSelectionAction } from './ClearSelectionAction';
import { ImportSelectionAction } from './ImportSelectionAction';
import { ShareSelectionAction } from './ShareSelectionAction';

type SelectionActionsProps = {
    shared: boolean;
    invalid?: boolean;
    document: SelectionDocument;
    personal: SelectionDocument;
};

/** The shared document is passed in full, so sharing is independent of visible filters. */
export function SelectionActions({
    shared: isSharedSelection,
    invalid = false,
    document: selectionDocument,
    personal: personalSelection,
}: SelectionActionsProps) {
    return (
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            {isSharedSelection && (
                <ImportSelectionAction document={selectionDocument} personal={personalSelection} />
            )}
            {!isSharedSelection && (invalid || !isSelectionEmpty(personalSelection)) && (
                <ClearSelectionAction />
            )}
            {!isSelectionEmpty(selectionDocument) && (
                <ShareSelectionAction document={selectionDocument} />
            )}
        </Stack>
    );
}
