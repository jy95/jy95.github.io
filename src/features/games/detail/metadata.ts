import { getTranslations } from 'next-intl/server';

import { contentMetadata, resolveLocale } from '@/i18n/metadata';
import { resolveGameDetails, resolveGameDetailsFor } from '@/lib/gameDetails';
import { gameDetailPath } from '@/features/games/detail/routes';
import type { GameDetailsResource } from '@/domain/games/details';

import type { DetailPageProps } from '@/features/catalog/metadata';
import type { Metadata } from 'next';

async function safeResolve(id: string, resource?: GameDetailsResource) {
    try {
        return resource ? await resolveGameDetailsFor(resource, id) : await resolveGameDetails(id);
    } catch {
        // Metadata must never take the page down; fall back to the layout defaults.
        return undefined;
    }
}

export async function gameDetailMetadata(rawLocale: string, id: string, resource?: GameDetailsResource): Promise<Metadata> {
    const locale = resolveLocale(rawLocale);
    const details = await safeResolve(id, resource);

    // Unknown id: the page renders notFound(), so keep it out of the index.
    if (!details) return { robots: { index: false, follow: false } };

    const t = await getTranslations({ locale, namespace: 'detailMetadata.game' });
    const { game, source } = details;
    const description = t(source, { title: game.title });

    // Keep old detail URLs indexable only through their resource-specific canonical URL.
    const canonicalResource = resource ?? (source === "published" ? details.category ?? "games" : source);
    const path = gameDetailPath(canonicalResource, id);
    return contentMetadata(locale, l => `/${l}${path}`, game.title, description, game.imagePath);
}

export async function gameDetailRouteMetadata({ params }: DetailPageProps): Promise<Metadata> {
    const { locale, id } = await params;
    return gameDetailMetadata(locale, id);
}

export async function gameDetailResourceRouteMetadata(
    { params }: DetailPageProps,
    resource: GameDetailsResource,
): Promise<Metadata> {
    const { locale, id } = await params;
    return gameDetailMetadata(locale, id, resource);
}
