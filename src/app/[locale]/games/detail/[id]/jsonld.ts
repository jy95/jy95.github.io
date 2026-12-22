import { toIso8601Duration } from "@/domain/games/duration";

import { getSiteUrl } from "@/lib/siteUrl";

import type { GameDetailsResponse } from "@/domain/games/details";
import type { CompanySummary } from "@/domain/companies/types";
import type { VideoGame, Organization, WithContext } from "schema-dts";

export function jsonLd(res: GameDetailsResponse) {

}

function publishedGameJsonLd(entry: Extract<GameDetailsResponse, { source: "published" }>): WithContext<VideoGame> {

    const game = entry.game;
    const thumbnailUrl = `${getSiteUrl()}${game.imagePath}`;

    return {
        "@context": "https://schema.org",
        "@type": "VideoGame",
        "@id": game.id,
        name: game.title,
        thumbnailUrl: thumbnailUrl,
        publisher: mapToOrganization(game.publishers),
        author: mapToOrganization(game.developers),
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