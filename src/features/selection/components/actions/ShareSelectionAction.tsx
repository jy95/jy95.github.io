'use client';

// Hooks
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';

// MUI
import Button from '@mui/material/Button';
import Snackbar from '@mui/material/Snackbar';
import ShareIcon from '@mui/icons-material/Share';

// Custom
import { getPathname } from '@/i18n/routing';
import { encodeSelection } from "@/features/selection/sharing/sharing";

// Type
import type { SelectionDocument } from '@/domain/selection/types';

type ShareSelectionActionProps = {
  document: SelectionDocument;
};

const isAbortError = (error: unknown) =>
  typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError';

export function ShareSelectionAction({ document }: ShareSelectionActionProps) {
  const t = useTranslations('selection');
  const locale = useLocale();
  const [copied, setCopied] = useState(false);

  async function share() {
    const selectionUrl = new URL(getPathname({ locale, href: '/selection' }), window.location.origin);
    selectionUrl.search = new URLSearchParams({ entries: await encodeSelection(document) }).toString();
    const url = selectionUrl.toString();

    try {
      if (navigator.share) {
        await navigator.share({ title: t('title'), url });
        return;
      }

      if (!navigator.clipboard) return;
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch (error) {
      // Closing the native share sheet is an intentional user action.
      if (isAbortError(error)) return;
      throw error;
    }
  }

  function handleShare() {
    void share().catch(error => {
      console.error('Failed to share selection:', error);
    });
  }

  return (
    <>
      <Button onClick={handleShare} startIcon={<ShareIcon />}>{t('share')}</Button>
      <Snackbar open={copied} autoHideDuration={3000} onClose={() => { setCopied(false); }} message={t('copied')} />
    </>
  );
}
