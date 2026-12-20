import { staticSectionMetadata } from '@/i18n/staticSectionMetadata';
import { getTranslations } from 'next-intl/server';
import { resolveLocale } from '@/i18n/metadata';
import { loadPublishedGames, toPublishedGame } from '@/lib/gamesData';
import { JsonLd, basePageNodes, breadcrumbNode, collectionNode, graph, localizedCanonical } from '@/lib/structuredData';
import { extractGameCardProps } from '@/domain/games';
import PageClient from './PageClient';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
    return staticSectionMetadata((await params).locale, 'games');
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
    const locale = resolveLocale((await params).locale);
    const [games, t] = await Promise.all([
        loadPublishedGames(),
        getTranslations({ locale, namespace: 'pageMetadata.games' }),
    ]);
    const name = t('title');
    const description = t('description');
    const nodes = [
        ...basePageNodes({ locale, pathname: '/games', name, description }),
        breadcrumbNode({ locale, items: [{ name: 'GamesPassionFR', pathname: '/' }, { name, pathname: '/games' }] }),
        ...collectionNode({
            locale,
            pathname: '/games',
            name,
            description,
            items: games.map(raw => {
                const game = toPublishedGame(raw);
                return {
                    name: game.title,
                    id: `${localizedCanonical('fr', `/fr/games/detail/${encodeURIComponent(extractGameCardProps(raw).id)}`)}#video-game`,
                };
            }),
        }),
    ];
    return (
        <>
            <JsonLd graph={graph(nodes)} />
            <PageClient />
        </>
    );
}
