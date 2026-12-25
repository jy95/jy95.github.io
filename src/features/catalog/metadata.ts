import { getTranslations } from 'next-intl/server';

import { getPathname } from '@/i18n/routing';
import type { Href } from '@/i18n/routing';
import { contentMetadata, resolveLocale } from '@/i18n/metadata';

import type { Metadata } from 'next';
import type { Locale } from 'next-intl';

type Entity = 'company' | 'series' | 'dlc';

const entityPathBuilders: readonly [Entity, (id: string) => Href][] = [
    ['company', id => ({ pathname: '/companies/[id]', params: { id } })],
    ['series', id => ({ pathname: '/series/[id]', params: { id } })],
    ['dlc', id => ({ pathname: '/games/[id]/dlcs', params: { id } })],
];

export type EntityFound = { name: string; count: number; imagePath: string };

export async function entityDetailMetadata(args: {
    locale: string;
    entity: Entity;
    found: EntityFound | undefined;
    pathnameFor: (locale: Locale) => string;
}): Promise<Metadata> {
    const locale = resolveLocale(args.locale);
    if (!args.found) return { robots: { index: false, follow: false } };

    const { name, count, imagePath } = args.found;
    const t = await getTranslations({ locale, namespace: 'detailMetadata' });
    const description = t(args.entity, { name, count });

    return contentMetadata(locale, args.pathnameFor, name, description, imagePath);
}

export type DetailPageProps = { params: Promise<{ locale: string; id: string }> };

type EntityRouteSource<
    Entry extends { id: string | number },
    Summary extends { name: string; imagePath: string },
> = {
    load: () => Promise<readonly Entry[]>;
    summarize: (entry: Entry) => Summary;
    count: (summary: Summary) => number;
};

/** Catalog entity URLs follow the configured as-needed locale prefix. */
export async function entityRouteMetadata<
    Entry extends { id: string | number },
    Summary extends { name: string; imagePath: string },
>(
    { params }: DetailPageProps,
    entity: Entity,
    source: EntityRouteSource<Entry, Summary>,
): Promise<Metadata> {
    const { locale, id } = await params;
    const route = entityPathBuilders.find(([currentEntity]) => currentEntity === entity);

    if (!route) throw new Error(`Unknown catalog entity: ${entity}`);
    const href = route[1](encodeURIComponent(id));
    const entry = (await source.load()).find(entry => String(entry.id) === id);
    const summary = entry === undefined ? undefined : source.summarize(entry);
    return entityDetailMetadata({
        locale, entity,
        found: summary && { name: summary.name, imagePath: summary.imagePath, count: source.count(summary) },
        pathnameFor: language => getPathname({ locale: language, href }),
    });
}

export function createEntityRoute<
    Entry extends { id: string | number },
    Summary extends { name: string; imagePath: string },
>(entity: Entity, source: EntityRouteSource<Entry, Summary>) {
    return {
        generateStaticParams: async () => (await source.load()).map(entry => ({ id: String(entry.id) })),
        generateMetadata: (props: DetailPageProps) => entityRouteMetadata(props, entity, source),
    };
}
