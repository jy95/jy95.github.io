import { getTranslations } from 'next-intl/server';

import { resolveLocale } from '@/i18n/metadata';
import { resolveGameDetails, gameDetailStaticParams } from '@/lib/gameDetails';
import { JsonLd } from '@/lib/structuredData';
import { gameJsonLd } from '@/lib/structuredDataEntities';
import PageClient from './PageClient';

import type { DetailPageProps } from '@/features/catalog/metadata';

export { gameDetailRouteMetadata as generateMetadata } from '@/features/games/detail/metadata';
export const generateStaticParams = gameDetailStaticParams;

export default async function GameDetailPage({ params }: DetailPageProps) {
    const { locale, id } = await params;
    const resolvedLocale = resolveLocale(locale);
    const details = await resolveGameDetails(id).catch(() => undefined);
    if (!details) return <PageClient params={Promise.resolve({ id })} />;

    const t = await getTranslations({ locale: resolvedLocale, namespace: 'detailMetadata.game' });
    const description = t(details.source, { title: details.game.title });
    const structuredData = await gameJsonLd({
        locale: resolvedLocale,
        id,
        game: details.game,
        category: details.source === 'published' ? details.category : undefined,
        source: details.source,
        title: details.game.title,
        description,
    });

    return (
        <>
            <JsonLd graph={structuredData} />
            <PageClient params={Promise.resolve({ id })} />
        </>
    );
}
