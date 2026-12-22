import { toIso8601Duration } from "@/domain/games/duration";
import { intToPlatform } from "@/domain/platforms";
import { intToGenre } from "@/domain/genres";
import { getSiteUrl } from "@/lib/siteUrl";

import type { CardGame } from "@/domain/games";
import type { CompanySummary } from "@/domain/companies/types";
import type { VideoGame, Organization, WithContext } from "schema-dts";

export function toJsonLd(game: CardGame): WithContext<VideoGame> {
    const thumbnailUrl = `${getSiteUrl()}${game.imagePath}`;
    const platform = game.platform !== undefined ? intToPlatform(game.platform) : undefined;
    const genres = game.genres?.map(intToGenre).filter(s => s !== undefined) ?? undefined;

    return {
        "@context": "https://schema.org",
        "@type": "VideoGame",
        "@id": game.id,
        name: game.title,
        gamePlatform: platform,
        thumbnailUrl: thumbnailUrl,
        publisher: mapToOrganization(game.publishers),
        author: mapToOrganization(game.developers),
        genre: genres,
        datePublished: game.releaseDate,
        associatedMedia: {
            "@type": "VideoObject",
            url: game.url,
            duration: toIso8601Duration(game.duration),
            uploadDate: game.availableAt
        }
    }
}

function mapToOrganization(companies: CompanySummary[] | undefined): Organization[] | undefined {

    if (!companies) {
        return undefined;
    }

    return companies.map(c => ({
        "@type": "Organization",
        name: c.name
    }));
}