import { getTranslations } from 'next-intl/server';

import { loadDlcGroups, toDlcDetail, toDlcSummary } from '@/app/api/dlcs/data';
import { entityRouteMetadata } from '@/features/catalog/metadata';
import { resolveLocale } from '@/i18n/metadata';
import { JsonLd } from '@/lib/structuredData';
import { dlcJsonLd } from '@/lib/structuredDataEntities';
import PageClient from './PageClient';

import type { DetailPageProps } from '@/features/catalog/metadata';

export async function generateStaticParams() {
    return (await loadDlcGroups()).map(entry => ({ id: String(entry.id) }));
}

export function generateMetadata(props: DetailPageProps) {
    return entityRouteMetadata(props, 'dlc', {
        load: loadDlcGroups,
        summarize: toDlcSummary,
        count: summary => summary.dlcsCount,
    });
}

export default async function DlcDetailPage({ params }: DetailPageProps) {
    const { locale, id } = await params;
    const entry = (await loadDlcGroups()).find(item => item.id === id);
    if (!entry) return <PageClient params={Promise.resolve({ id })} />;
    const resolvedLocale = resolveLocale(locale);
    const detail = toDlcDetail(entry);
    const t = await getTranslations({ locale: resolvedLocale, namespace: 'detailMetadata' });
    const description = t('dlc', { name: detail.name, count: detail.items.length });
    return (
        <>
            <JsonLd graph={dlcJsonLd({ locale: resolvedLocale, detail, description })} />
            <PageClient params={Promise.resolve({ id })} />
        </>
    );
}
