import { useSearchParams } from 'next/navigation';

import { emptySelection } from '@/domain/selection/operations';
import { usePersonalSelection } from '@/features/selection/storage/hooks';
import { useSharedSelection } from '@/features/selection/sharing/useSharedSelection';

const EMPTY_SELECTION = emptySelection();

/**
 * Chooses the source document before catalogue loading:
 * a valid shared URL takes precedence over the visitor's personal selection.
 */
export function useSelectionDocument() {
    const selectionSearchParams = useSearchParams();
    const sharedSelectionState = useSharedSelection(selectionSearchParams.get('entries'));
    const personalSelection = usePersonalSelection();

    if (!personalSelection.hydrated || sharedSelectionState.status === 'loading') {
        return { status: 'loading', document: EMPTY_SELECTION, shared: false } as const;
    }

    if (sharedSelectionState.status === 'error') {
        return {
            status: 'error',
            document: EMPTY_SELECTION,
            shared: true,
            storageAvailable: personalSelection.storageAvailable,
        } as const;
    }

    const isSharedSelection = sharedSelectionState.status === 'ready';

    return {
        status: 'ready',
        document: isSharedSelection ? sharedSelectionState.document : personalSelection.document,
        personal: personalSelection.document,
        shared: isSharedSelection,
        storageAvailable: personalSelection.storageAvailable,
        invalid: !isSharedSelection && personalSelection.invalid,
    } as const;
}
