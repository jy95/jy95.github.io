import { getTranslations } from 'next-intl/server';

import { loadSeries, toSeriesDetail, toSeriesSummary } from '@/app/api/series/data';
import { entityRouteMetadata } from '@/features/catalog/metadata';
import { resolveLocale } from '@/i18n/metadata';
import { JsonLd } from '@/lib/structuredData';
import { seriesJsonLd } from '@/lib/structuredDataEntities';
import PageClient from './PageClient';

import type { DetailPageProps } from '@/features/catalog/metadata';

export async function generateStaticParams() {
    return (await loadSeries()).map(entry => ({ id: String(entry.id) }));
}

export function generateMetadata(props: DetailPageProps) {
    return entityRouteMetadata(props, 'series', {
        load: loadSeries,
        summarize: toSeriesSummary,
        count: summary => summary.gamesCount,
    });
}

export default async function SeriesDetailPage({ params }: DetailPageProps) {
    const { locale, id } = await params;
    const entry = (await loadSeries()).find(item => String(item.id) === id);
    if (!entry) return <PageClient params={Promise.resolve({ id })} />;
    const resolvedLocale = resolveLocale(locale);
    const detail = await toSeriesDetail(entry);
    const t = await getTranslations({ locale: resolvedLocale, namespace: 'detailMetadata' });
    const description = t('series', { name: detail.name, count: detail.items.length });
    return (
        <>
            <JsonLd graph={seriesJsonLd({ locale: resolvedLocale, detail, description })} />
            <PageClient params={Promise.resolve({ id })} />
        </>
    );
}
