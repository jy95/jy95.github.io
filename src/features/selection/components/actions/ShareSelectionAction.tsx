'use client';

// Hooks
import { useLocale, useTranslations } from 'next-intl';

// MUI
import Button from '@mui/material/Button';
import ShareIcon from '@mui/icons-material/Share';

// Custom
import { getPathname } from '@/i18n/routing';
import { encodeSelection } from "@/features/selection/sharing/sharing";

// Type
import type { SelectionDocument } from '@/domain/selection/types';

type ShareSelectionActionProps = {
  document: SelectionDocument;
};

export function ShareSelectionAction({ document }: ShareSelectionActionProps) {
  const t = useTranslations('selection');
  const locale = useLocale();

  async function share() {

    const selectionUrl = new URL(getPathname({ locale, href: '/selection' }), window.location.origin);
    selectionUrl.search = new URLSearchParams({ entries: await encodeSelection(document) }).toString();
    const url = selectionUrl.toString();

    try {
      if (navigator.share) {
        await navigator.share({ title: t('title'), url });
        return;
      }

      await navigator.clipboard?.writeText(url);
    } catch (error) {
      // Closing the native share sheet is an intentional user action.
      if (error instanceof Error && error.name === 'AbortError') return;
      throw error;
    }
  }

  return <Button onClick={share} startIcon={<ShareIcon />}>{t('share')}</Button>;
}
