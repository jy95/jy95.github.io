'use client';

import { useLocale, useTranslations } from 'next-intl';
import Button from '@mui/material/Button';
import ShareIcon from '@mui/icons-material/Share';

import { getPathname } from '@/i18n/routing';
import { encodeSelection } from '@/features/selection/sharing/sharing';
import type { SelectionDocument } from '@/domain/selection/types';

type ShareSelectionActionProps = {
    document: SelectionDocument;
};

function isShareCancelled(error: unknown): boolean {
    return typeof error === 'object'
        && error !== null
        && 'name' in error
        && error.name === 'AbortError';
}

export function ShareSelectionAction({ document: selectionDocument }: ShareSelectionActionProps) {
    const t = useTranslations('selection');
    const locale = useLocale();

    async function shareSelection() {
        const encodedEntries = await encodeSelection(selectionDocument);
        const selectionUrl = new URL(
            getPathname({ locale, href: '/selection' }),
            window.location.origin
        );

        // Keep the existing entries parameter and compressed payload format for old links.
        selectionUrl.searchParams.set('entries', encodedEntries);
        const url = selectionUrl.toString();

        try {
            // Clipboard is best-effort; native sharing should still work without it.
            await navigator.clipboard?.writeText(url);
        } catch {
            // Clipboard permissions vary by browser; Web Share may still be available.
        }

        try {
            // Always attempt both channels; an unsupported optional API simply does nothing.
            await navigator?.share?.({ title: t('title'), url });
        } catch (error) {
            // Dismissing the native share sheet is an intentional user action.
            if (isShareCancelled(error)) return;
            throw error;
        }
    }

    function handleShare() {
        // React event handlers should stay synchronous; handle async failures explicitly.
        void shareSelection().catch((error: unknown) => {
            console.error('Failed to share selection:', error);
        });
    }

    return (
        <Button onClick={handleShare} startIcon={<ShareIcon />}>
            {t('share')}
        </Button>
    );
}
