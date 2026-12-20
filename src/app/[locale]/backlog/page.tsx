// Hooks
import { getTranslations} from 'next-intl/server';

import { staticSectionMetadata } from '@/i18n/staticSectionMetadata';
import BacklogViewerClient from '@/components/backlog/BacklogViewerClient';
import { resolveLocale } from '@/i18n/metadata';
import { loadBacklogGames, toBacklogEntry } from '@/lib/gamesData';
import { JsonLd, basePageNodes, breadcrumbNode, collectionNode, graph, localizedCanonical } from '@/lib/structuredData';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
    return staticSectionMetadata((await params).locale, 'backlog');
}

export default async function BacklogViewer({ params }: { params: Promise<{ locale: string }> }) {
    const locale = resolveLocale((await params).locale);
    const [backlog, tPage] = await Promise.all([
        loadBacklogGames(),
        getTranslations({ locale, namespace: 'pageMetadata.backlog' }),
    ]);

    // Using a query hook automatically fetches data and returns query values
    const t = await getTranslations("backlog");
    const name = tPage('title');
    const description = tPage('description');
    const nodes = [
        ...basePageNodes({ locale, pathname: '/backlog', name, description }),
        breadcrumbNode({ locale, items: [{ name: 'GamesPassionFR', pathname: '/' }, { name, pathname: '/backlog' }] }),
        ...collectionNode({
            locale,
            pathname: '/backlog',
            name,
            description,
            items: backlog.map(entry => {
                const game = toBacklogEntry(entry);
                return {
                    name: game.title,
                    id: `${localizedCanonical('fr', `/fr/games/detail/${encodeURIComponent(game.id)}`)}#video-game`,
                };
            }),
        }),
    ];

    const propsClient = {
      titleLabel: t("columns.title"),
      platformLabel: t("columns.platform"),
      notesLabel: t("columns.notes"),
      hltbLabel: t("columns.hltb_main"),
      votesLabel: t("columns.votes")
    }

    return (
      <div style={{ display: 'flex', flexDirection: 'column' }}>
          <JsonLd graph={graph(nodes)} />
        <BacklogViewerClient {...propsClient} />
      </div>
    )

}