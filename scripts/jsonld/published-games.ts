import { loadPublishedGames, toPublishedGame } from '@/lib/gamesData';
import { toIso8601Duration } from '@/domain/games';
import { getSiteUrl } from '@/lib/siteUrl';
import { intToPlatform, intToGenre } from '../tasks/common/utils';
import { writeJsonFile } from "../extractors/common/runExtractor";

import type {RawPublishedGame} from "@/lib/gamesData";
import type {VideoGame, WithContext} from 'schema-dts';

export async function extractSEOForPublishedGames(outputFolderPath: string) {
    const games = await loadPublishedGames();
    const enrichedGames = games.map(mapToSchema);
    return Promise.allSettled(
        enrichedGames.map(g => writeJsonFile(`${outputFolderPath}/${g['@id']!}.json`, g))
    )
}

function mapToSchema(game: RawPublishedGame): WithContext<VideoGame> {
    
    const enrichedGame = toPublishedGame(game);
    const platform = enrichedGame.platform ? intToPlatform(enrichedGame.platform) : undefined;
    const thumbnailUrl = `${getSiteUrl()}${enrichedGame.imagePath}`;
    const genres = enrichedGame.genres ? enrichedGame.genres.map(intToGenre) : undefined;
    const publishers = enrichedGame.publishers?.map(p => p.name);
    const developers = enrichedGame.developers?.map(d => d.name);

    return {
        "@context": 'https://schema.org',
        "@type": 'VideoGame',
        "@id": enrichedGame.id,
        name: enrichedGame.title,
        thumbnailUrl: thumbnailUrl,
        gamePlatform: platform,
        genre: genres,
        publisher: publishers,
        author: developers,
        datePublished: enrichedGame.releaseDate,
        associatedMedia: {
            "@type": 'VideoObject',
            url: enrichedGame.url,
            duration: toIso8601Duration(enrichedGame.duration),
            uploadDate: enrichedGame.availableAt,
        }
    }
}