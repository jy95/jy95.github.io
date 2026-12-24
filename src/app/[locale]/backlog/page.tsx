// Hooks
import { getTranslations } from 'next-intl/server';

import { staticSectionMetadataFor } from '@/i18n/staticSectionMetadataFor';
import BacklogViewerClient from '@/components/backlog/BacklogViewerClient';

export const generateMetadata = staticSectionMetadataFor('backlog');

export default async function BacklogViewer() {
    const t = await getTranslations("backlog");

    const propsClient = {
      titleLabel: t("columns.title"),
      platformLabel: t("columns.platform"),
      notesLabel: t("columns.notes"),
      hltbLabel: t("columns.hltb_main"),
      votesLabel: t("columns.votes")
    }

    return (
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <BacklogViewerClient {...propsClient} />
      </div>
    )
}
