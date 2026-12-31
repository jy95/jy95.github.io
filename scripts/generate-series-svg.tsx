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

interface ImageSlot {
    x: number;
    y: number;
    width: number;
    height: number;
}

const repositoryRoot = resolve(
    dirname(fileURLToPath(import.meta.url)),
    '..',
);

const canvasSize = 310;
const tileSize = 150;
const secondPosition = 160;
const maximumCovers = 4;

/** Every supported cover count maps directly to its SVG image positions. */
const imageSlots = new Map<number, ImageSlot[]>([
    [0, []],
    [1, [
        { x: 0, y: 0, width: canvasSize, height: canvasSize },
    ]],
    [2, [
        { x: 0, y: 0, width: tileSize, height: canvasSize },
        {
            x: secondPosition,
            y: 0,
            width: tileSize,
            height: canvasSize,
        },
    ]],
    [3, [
        { x: 0, y: 0, width: tileSize, height: canvasSize },
        { x: secondPosition, y: 0, width: tileSize, height: tileSize },
        {
            x: secondPosition,
            y: secondPosition,
            width: tileSize,
            height: tileSize,
        },
    ]],
    [4, [
        { x: 0, y: 0, width: tileSize, height: tileSize },
        { x: secondPosition, y: 0, width: tileSize, height: tileSize },
        { x: 0, y: secondPosition, width: tileSize, height: tileSize },
        {
            x: secondPosition,
            y: secondPosition,
            width: tileSize,
            height: tileSize,
        },
    ]],
]);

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
    const slots = imageSlots.get(covers.length) ?? [];
    const slotIterator = slots.values();
    const images = covers.map(source => {
        const slot = slotIterator.next().value;
        if (!slot) {
            throw new Error('Missing SVG slot for cover');
        }

        return (
            <image
                key={`${slot.x}-${slot.y}`}
                x={slot.x}
                y={slot.y}
                width={slot.width}
                height={slot.height}
                href={`data:image/png;base64,${source.toString('base64')}`}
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
    root: string,
): string {
    const coverId = game.coverId ?? '';

    if (!/^[A-Za-z0-9_-]+$/.test(coverId)) {
        throw new Error(
            `Invalid cover identifier for game ${game.id}: ${coverId || 'missing'}`,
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

function getErrorMessage(error: unknown): string {
    if (
        typeof error === 'object' &&
        error !== null &&
        'message' in error
    ) {
        return String(error.message);
    }

    return String(error);
}

async function loadGameCover(
    game: SeriesCoverGame,
    seriesId: number,
    root: string,
): Promise<Buffer> {
    let source: string | undefined;

    try {
        source = getGameCoverPath(game, root);
        return await sharp(await readFile(source)).png().toBuffer();
    } catch (cause) {
        const details = source ?? (
            getErrorMessage(cause)
        );

        throw new Error(
            `Cannot load cover for series ${seriesId}, game ${game.id}: ${details}`,
            { cause },
        );
    }
}

export async function embedSeriesCovers(
    serie: SeriesCover,
    root = repositoryRoot,
): Promise<Buffer[]> {
    const sources: Buffer[] = [];

    for (const game of serie.games.slice(0, maximumCovers)) {
        sources.push(await loadGameCover(game, serie.id, root));
    }

    return sources;
}

function getSeriesOutputPath(serie: SeriesCover, root: string): string {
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
    const outputPath = getSeriesOutputPath(serie, root);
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

// Importing this module does not open the database or generate files.
if (
    process.argv[1] &&
    import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
    generateSeriesCovers()
        .then(results => {
            const failures = results.filter(result => result.status === 'rejected');

            console.log(
                `Series covers: ${results.length - failures.length} generated, ${failures.length} failed.`,
            );

            if (failures.length) {
                console.error(failures.map(result =>
                    result.status === 'rejected' ? getErrorMessage(result.reason) : '',
                ).join('\n'));
                process.exitCode = 1;
            }
        })
        .catch((error: unknown) => {
            console.error(getErrorMessage(error));
            process.exitCode = 1;
        });
}
