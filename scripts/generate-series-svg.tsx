import sharp from 'sharp';
import { mkdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { renderToStaticMarkup } from 'react-dom/server';

import { COVER_PATHS } from '@/domain/games/coverPaths';

import { withDatabase } from './common/db';
import { convertBufferToWebp } from './common/imageConvert';

import type { Database } from 'better-sqlite3';

export interface SeriesCoverGame {
    id: number;
    coverId: string | null;
}

interface SeriesRow {
    id: number;
    name: string;
}

export interface SeriesCover extends SeriesRow {
    games: SeriesCoverGame[];
}

type ImageSlot = readonly [
    x: number,
    y: number,
    width: number,
    height: number,
];

const repositoryRoot = resolve(
    dirname(fileURLToPath(import.meta.url)),
    '..',
);

const canvasSize = 310;
const tileSize = 150;
const secondPosition = 160;
const maximumCovers = 4;

/** SVG positions for zero to four covers, indexed by cover count. */
const imageLayouts: ImageSlot[][] = [
    [],
    [[0, 0, canvasSize, canvasSize]],
    [
        [0, 0, tileSize, canvasSize],
        [secondPosition, 0, tileSize, canvasSize],
    ],
    [
        [0, 0, tileSize, canvasSize],
        [secondPosition, 0, tileSize, tileSize],
        [secondPosition, secondPosition, tileSize, tileSize],
    ],
    [
        [0, 0, tileSize, tileSize],
        [secondPosition, 0, tileSize, tileSize],
        [0, secondPosition, tileSize, tileSize],
        [secondPosition, secondPosition, tileSize, tileSize],
    ],
];

/**
 * Retain empty series.
 * Select the first four games by release date, then database ID.
 */
export function querySeries(db: Database): SeriesCover[] {
    const series = db.prepare<[], SeriesRow>(`
        SELECT id, name
        FROM series
        ORDER BY id ASC
    `).all();

    const games = db.prepare<[number], SeriesCoverGame>(`
        SELECT
            g.id,
            COALESCE(g.playlistId, g.videoId) AS coverId
        FROM series AS s
        JOIN series_games AS sg ON sg.serie = s.id
        JOIN games AS g ON g.id = sg.game
        WHERE s.id = ?
        ORDER BY g.releaseDate ASC, g.id ASC
        LIMIT 4
    `);

    return series.map(serie => ({
        ...serie,
        games: games.all(serie.id),
    }));
}

/** Load series through the shared helper, which owns database cleanup. */
export function loadSeries(): Promise<SeriesCover[]> {
    return withDatabase(
        { readonly: true, fileMustExist: true },
        querySeries,
    );
}

/**
 * Generate an SVG without database or filesystem access.
 * Empty input produces a transparent canvas; extra covers are ignored.
 */
export function generateSeriesSvg(
    name: string,
    sources: readonly Buffer[],
): string {
    const covers = sources.slice(0, maximumCovers);
    const slots = imageLayouts[covers.length] ?? [];
    const images = covers.map((cover, index) => {
        const slot = slots[index];

        if (!slot || !Buffer.isBuffer(cover)) {
            return null;
        }

        const [x, y, width, height] = slot;
        const href = `data:image/png;base64,${cover.toString('base64')}`;

        return (
            <image
                key={index}
                x={x}
                y={y}
                width={width}
                height={height}
                href={href}
                preserveAspectRatio="xMidYMid slice"
            />
        );
    });

    return renderToStaticMarkup(
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width={canvasSize}
            height={canvasSize}
            viewBox={`0 0 ${canvasSize} ${canvasSize}`}
        >
            <title>{name}</title>
            {images}
        </svg>,
    );
}

function getGameCoverPath(
    game: SeriesCoverGame,
    seriesId: number,
    root: string,
): string {
    const coverId = game.coverId ?? '';

    if (!/^[A-Za-z0-9_-]+$/.test(coverId)) {
        const cause = new Error(`Invalid cover identifier: ${coverId || 'missing'}`);
        throw new Error(
            `Cannot load cover for series ${seriesId}, game ${game.id}: ${cause.message}`,
            { cause },
        );
    }

    return resolve(
        root,
        'public',
        COVER_PATHS.games.slice(1),
        coverId,
        'cover.webp',
    );
}

async function loadGameCover(
    game: SeriesCoverGame,
    seriesId: number,
    root: string,
): Promise<Buffer> {
    const source = getGameCoverPath(game, seriesId, root);

    try {
        return await sharp(await readFile(source)).png().toBuffer();
    } catch (cause) {
        throw new Error(
            `Cannot load cover for series ${seriesId}, game ${game.id}: ${source}`,
            { cause },
        );
    }
}

export function embedSeriesCovers(
    serie: SeriesCover,
    root = repositoryRoot,
): Promise<Buffer[]> {
    return Promise.all(
        serie.games
            .slice(0, maximumCovers)
            .map(game => loadGameCover(game, serie.id, root)),
    );
}

function getSeriesCoverPath(serie: SeriesCover, root: string): string {
    if (!Number.isSafeInteger(serie.id) || serie.id <= 0) {
        throw new Error(`Invalid series ID: ${serie.id}`);
    }

    return resolve(
        root,
        'public',
        'seriescovers',
        String(serie.id),
        'cover.webp',
    );
}

export async function writeSeriesCover(
    serie: SeriesCover,
    root = repositoryRoot,
): Promise<void> {
    const outputPath = getSeriesCoverPath(serie, root);
    const sources = await embedSeriesCovers(serie, root);
    const svg = generateSeriesSvg(serie.name, sources);

    await mkdir(dirname(outputPath), { recursive: true });

    try {
        await convertBufferToWebp(Buffer.from(svg, 'utf8'), outputPath);
    } catch (cause) {
        throw new Error(
            `Cannot convert cover for series ${serie.id} (${serie.name})`,
            { cause },
        );
    }
}

export async function generateSeriesCovers() {
    const series = await loadSeries();
    return Promise.allSettled(series.map(serie => writeSeriesCover(serie)));
}

function reportSeriesResults(results: PromiseSettledResult<void>[]): void {
    const failures = results.flatMap(result =>
        result.status === 'rejected'
            ? [String((result.reason as Error)?.message ?? result.reason)]
            : [],
    );

    console.log([
        `Series covers: ${results.length - failures.length} generated, ${failures.length} failed.`,
        ...failures,
    ].join('\n'));

    process.exitCode = Number(failures.length > 0);
}

// Importing this module does not open the database or generate files.
if (
    process.argv[1] &&
    import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
    generateSeriesCovers().then(reportSeriesResults, error => {
        console.error(String((error as Error)?.message ?? error));
        process.exitCode = 1;
    });
}
