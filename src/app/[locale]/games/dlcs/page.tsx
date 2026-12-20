import { staticSectionMetadata } from '@/i18n/staticSectionMetadata';
import { getTranslations } from 'next-intl/server';
import { resolveLocale } from '@/i18n/metadata';
import { loadDlcGroups, toDlcSummary } from '@/app/api/dlcs/data';
import { JsonLd, basePageNodes, breadcrumbNode, collectionNode, graph, localizedCanonical } from '@/lib/structuredData';
import PageClient from './PageClient';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
    return staticSectionMetadata((await params).locale, 'dlcs');
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
    const locale = resolveLocale((await params).locale);
    const [groups, t] = await Promise.all([
        loadDlcGroups(),
        getTranslations({ locale, namespace: 'pageMetadata.dlcs' }),
    ]);
    const name = t('title');
    const description = t('description');
    const nodes = [
        ...basePageNodes({ locale, pathname: '/games/dlcs', name, description }),
        breadcrumbNode({ locale, items: [{ name: 'GamesPassionFR', pathname: '/' }, { name, pathname: '/games/dlcs' }] }),
        ...collectionNode({
            locale,
            pathname: '/games/dlcs',
            name,
            description,
            items: groups.map(group => ({
                name: toDlcSummary(group).name,
                id: `${localizedCanonical('fr', `/games/dlcs/${encodeURIComponent(group.id)}`)}#collection`,
            })),
        }),
    ];
    return <><JsonLd graph={graph(nodes)} /><PageClient /></>;
}
