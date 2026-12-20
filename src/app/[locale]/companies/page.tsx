import { staticSectionMetadata } from '@/i18n/staticSectionMetadata';
import { getTranslations } from 'next-intl/server';
import { resolveLocale } from '@/i18n/metadata';
import { loadCompanies, toCompanySummary } from '@/app/api/companies/data';
import { JsonLd, basePageNodes, breadcrumbNode, collectionNode, graph, localizedCanonical } from '@/lib/structuredData';
import PageClient from './PageClient';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
    return staticSectionMetadata((await params).locale, 'companies');
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
    const locale = resolveLocale((await params).locale);
    const [companies, t] = await Promise.all([
        loadCompanies(),
        getTranslations({ locale, namespace: 'pageMetadata.companies' }),
    ]);
    const name = t('title');
    const description = t('description');
    const nodes = [
        ...basePageNodes({ locale, pathname: '/companies', name, description }),
        breadcrumbNode({ locale, items: [{ name: 'GamesPassionFR', pathname: '/' }, { name, pathname: '/companies' }] }),
        ...collectionNode({
            locale,
            pathname: '/companies',
            name,
            description,
            items: companies.map(entry => ({
                name: toCompanySummary(entry, 'all').name,
                id: `${localizedCanonical('fr', `/companies/${entry.id}`)}#organization`,
            })),
        }),
    ];
    return <><JsonLd graph={graph(nodes)} /><PageClient /></>;
}
