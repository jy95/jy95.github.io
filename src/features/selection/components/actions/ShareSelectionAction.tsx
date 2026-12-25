'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import Button from '@mui/material/Button';
import Snackbar from '@mui/material/Snackbar';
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
    const [copied, setCopied] = useState(false);

    async function shareSelection() {
        const encodedEntries = await encodeSelection(selectionDocument);
        const selectionUrl = new URL(
            getPathname({ locale, href: '/selection' }),
            window.location.origin
        );

        // Keep the existing entries parameter and compressed payload format for old links.
        selectionUrl.searchParams.set('entries', encodedEntries);
        const url = selectionUrl.toString();

        let copiedToClipboard = false;

        try {
            // Attempt clipboard first. If the browser denies permission, still try native sharing.
            await navigator.clipboard?.writeText(url);
            copiedToClipboard = typeof navigator.clipboard?.writeText === 'function';
        } catch {
            // Clipboard permissions vary by browser; Web Share may still be available.
        }

        if (copiedToClipboard) setCopied(true);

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
        <>
            <Button onClick={handleShare} startIcon={<ShareIcon />}>
                {t('share')}
            </Button>
            <Snackbar
                open={copied}
                autoHideDuration={3000}
                onClose={() => { setCopied(false); }}
                message={t('copied')}
            />
        </>
    );
}
