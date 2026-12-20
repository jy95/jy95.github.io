import { staticSectionMetadata } from '@/i18n/staticSectionMetadata';
import { getTranslations } from 'next-intl/server';
import { resolveLocale } from '@/i18n/metadata';
import { loadSeries, toSeriesSummary } from '@/app/api/series/data';
import { JsonLd, basePageNodes, breadcrumbNode, collectionNode, graph, localizedCanonical } from '@/lib/structuredData';
import PageClient from './PageClient';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
    return staticSectionMetadata((await params).locale, 'series');
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
    const locale = resolveLocale((await params).locale);
    const [series, t] = await Promise.all([
        loadSeries(),
        getTranslations({ locale, namespace: 'pageMetadata.series' }),
    ]);
    const name = t('title');
    const description = t('description');
    const nodes = [
        ...basePageNodes({ locale, pathname: '/games/series', name, description }),
        breadcrumbNode({ locale, items: [{ name: 'GamesPassionFR', pathname: '/' }, { name, pathname: '/games/series' }] }),
        ...collectionNode({
            locale,
            pathname: '/games/series',
            name,
            description,
            items: series.map(entry => ({
                name: toSeriesSummary(entry).name,
                id: `${localizedCanonical('fr', `/games/series/${entry.id}`)}#video-game-series`,
            })),
        }),
    ];
    return <><JsonLd graph={graph(nodes)} /><PageClient /></>;
}
