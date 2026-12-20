import { staticSectionMetadata } from '@/i18n/staticSectionMetadata';
import { getTranslations } from 'next-intl/server';
import { resolveLocale } from '@/i18n/metadata';
import { loadPlanningGames, toPlanningEntry } from '@/lib/gamesData';
import { JsonLd, basePageNodes, breadcrumbNode, collectionNode, graph, localizedCanonical } from '@/lib/structuredData';
import { extractGameCardProps } from '@/domain/games';
import PageClient from './PageClient';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
    return staticSectionMetadata((await params).locale, 'planning');
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
    const locale = resolveLocale((await params).locale);
    const [games, t] = await Promise.all([
        loadPlanningGames(),
        getTranslations({ locale, namespace: 'pageMetadata.planning' }),
    ]);
    const name = t('title');
    const description = t('description');
    const nodes = [
        ...basePageNodes({ locale, pathname: '/planning', name, description }),
        breadcrumbNode({ locale, items: [{ name: 'GamesPassionFR', pathname: '/' }, { name, pathname: '/planning' }] }),
        ...collectionNode({
            locale,
            pathname: '/planning',
            name,
            description,
            items: games.map(raw => {
                const game = toPlanningEntry(raw);
                return {
                    name: game.title,
                    id: `${localizedCanonical('fr', `/fr/games/detail/${encodeURIComponent(extractGameCardProps(raw).id)}`)}#video-game`,
                };
            }),
        }),
    ];
    return <><JsonLd graph={graph(nodes)} /><PageClient /></>;
}
