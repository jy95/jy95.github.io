import { getTranslations } from 'next-intl/server';

import { loadCompanies, toCompanyDetail, toCompanySummary } from '@/app/api/companies/data';
import { entityRouteMetadata } from '@/features/catalog/metadata';
import { resolveLocale } from '@/i18n/metadata';
import { JsonLd } from '@/lib/structuredData';
import { companyJsonLd } from '@/lib/structuredDataEntities';
import PageClient from './PageClient';

import type { DetailPageProps } from '@/features/catalog/metadata';

export async function generateStaticParams() {
    return (await loadCompanies()).map(entry => ({ id: String(entry.id) }));
}

export function generateMetadata(props: DetailPageProps) {
    return entityRouteMetadata(props, 'company', {
        load: loadCompanies,
        summarize: entry => toCompanySummary(entry, 'all'),
        count: summary => summary.gamesCount,
    });
}

export default async function CompanyDetailPage({ params }: DetailPageProps) {
    const { locale, id } = await params;
    const entry = (await loadCompanies()).find(item => String(item.id) === id);
    if (!entry) return <PageClient params={Promise.resolve({ id })} />;
    const resolvedLocale = resolveLocale(locale);
    const detail = toCompanyDetail(entry);
    const t = await getTranslations({ locale: resolvedLocale, namespace: 'detailMetadata' });
    const description = t('company', { name: detail.name, count: new Set([
        ...detail.developerGames.map(game => game.id),
        ...detail.publisherGames.map(game => game.id),
    ]).size });
    return (
        <>
            <JsonLd graph={companyJsonLd({ locale: resolvedLocale, detail, description })} />
            <PageClient params={Promise.resolve({ id })} />
        </>
    );
}
