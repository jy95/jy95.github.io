import Database from 'better-sqlite3';
import sharp from 'sharp';
import { mkdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { withDatabase } from './common/db';
import { convertBufferToWebp } from './common/imageConvert';
import {
    embedSeriesCovers,
    generateSeriesSvg,
    loadSeries,
    querySeries,
    writeSeriesCover,
} from './generate-series-svg';

import type { SeriesCover } from './generate-series-svg';

vi.mock('node:fs/promises', async importOriginal => {
    const actual = await importOriginal<typeof import('node:fs/promises')>();
    const mock = {
        ...actual,
        mkdir: vi.fn(),
        readFile: vi.fn(),
    };

    return { ...mock, default: mock };
});

vi.mock('./common/db', () => ({
    withDatabase: vi.fn(),
}));

vi.mock('./common/imageConvert', () => ({
    convertBufferToWebp: vi.fn(),
}));

const layouts: number[][][] = [
    [],
    [[0, 0, 310, 310]],
    [[0, 0, 150, 310], [160, 0, 150, 310]],
    [[0, 0, 150, 310], [160, 0, 150, 150], [160, 160, 150, 150]],
    [
        [0, 0, 150, 150],
        [160, 0, 150, 150],
        [0, 160, 150, 150],
        [160, 160, 150, 150],
    ],
];

const serie: SeriesCover = {
    id: 12,
    name: 'A & B',
    games: [
        { id: 3, coverId: 'playlist' },
        { id: 4, coverId: 'video' },
    ],
};

function createDatabase(): Database.Database {
    const db = new Database(':memory:');

    db.exec(`
        PRAGMA foreign_keys = ON;

        CREATE TABLE series (
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL
        );

        CREATE TABLE games (
            id INTEGER PRIMARY KEY,
            playlistId TEXT,
            videoId TEXT,
            releaseDate TEXT NOT NULL
        );

        CREATE TABLE series_games (
            serie INTEGER NOT NULL REFERENCES series(id),
            game INTEGER NOT NULL REFERENCES games(id),
            UNIQUE(serie, game)
        );

        INSERT INTO series VALUES
            (1, 'Series'),
            (2, 'Empty');

        INSERT INTO games VALUES
            (1, 'playlist', 'ignored', '2000-01-01'),
            (2, NULL, 'video', '2000-01-01'),
            (3, NULL, 'earlier', '1990-01-01'),
            (4, NULL, 'later', '2010-01-01'),
            (5, NULL, 'last', '2020-01-01');

        INSERT INTO series_games VALUES
            (1, 5),
            (1, 2),
            (1, 4),
            (1, 1),
            (1, 3);
    `);

    return db;
}

function mockWithDatabase(db: Database.Database): void {
    vi.mocked(withDatabase).mockImplementation(async (_options, callback) => {
        try {
            return await callback(db);
        } finally {
            db.close();
        }
    });
}

let sourceWebp = Buffer.alloc(0);
let sourcePng = Buffer.alloc(0);

beforeEach(async () => {
    vi.resetAllMocks();

    const image = {
        create: {
            width: 20,
            height: 30,
            channels: 4 as const,
            background: '#ff0000',
        },
    };

    sourceWebp = await sharp(image).webp().toBuffer();
    sourcePng = await sharp(image).png().toBuffer();

    vi.mocked(readFile).mockResolvedValue(sourceWebp);
    vi.mocked(mkdir).mockResolvedValue(undefined);
    vi.mocked(convertBufferToWebp).mockResolvedValue(undefined);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe('SVG generation', () => {
    it.each([0, 1, 2, 3, 4, 5])(
        'renders the layout for %i covers',
        count => {
            const sources = Array.from({ length: count }, () => sourcePng);
            const svg = generateSeriesSvg('Series', sources);
            const document = new DOMParser().parseFromString(
                svg,
                'image/svg+xml',
            );

            expect(document.querySelector('parsererror')).toBeNull();

            const root = document.documentElement;
            expect(root.getAttribute('width')).toBe('310');
            expect(root.getAttribute('height')).toBe('310');
            expect(root.getAttribute('viewBox')).toBe('0 0 310 310');

            const images = Array.from(document.querySelectorAll('image'));
            expect(images).toHaveLength(Math.min(count, 4));
            expect(images.map(image =>
                ['x', 'y', 'width', 'height'].map(attribute =>
                    Number(image.getAttribute(attribute)),
                ),
            )).toEqual(layouts[Math.min(count, 4)]);

            images.forEach(image => {
                expect(image.getAttribute('href')).toBe(
                    `data:image/png;base64,${sourcePng.toString('base64')}`,
                );
                expect(image.getAttribute('preserveAspectRatio'))
                    .toBe('xMidYMid slice');
            });
        },
    );

    it('escapes the series name and rasterizes to WebP', async () => {
        const name = `A & <B> "C" 'D'`;
        const svg = generateSeriesSvg(name, [sourcePng]);
        const document = new DOMParser().parseFromString(
            svg,
            'image/svg+xml',
        );

        expect(document.querySelector('parsererror')).toBeNull();
        expect(document.querySelector('title')?.textContent).toBe(name);
        expect(svg).toContain('&amp;');
        expect(svg).toContain('&lt;');
        expect(svg).toContain('&gt;');

        const webp = await sharp(Buffer.from(svg)).webp().toBuffer();
        expect(await sharp(webp).metadata()).toMatchObject({
            format: 'webp',
            width: 310,
            height: 310,
        });
    });
});

describe('database queries', () => {
    it('orders games, prefers playlist IDs and retains empty series', () => {
        const db = createDatabase();

        try {
            expect(querySeries(db)).toEqual([
                {
                    id: 1,
                    name: 'Series',
                    games: [
                        { id: 3, coverId: 'earlier' },
                        { id: 1, coverId: 'playlist' },
                        { id: 2, coverId: 'video' },
                        { id: 4, coverId: 'later' },
                    ],
                },
                { id: 2, name: 'Empty', games: [] },
            ]);
        } finally {
            db.close();
        }
    });

    it('delegates connection cleanup to withDatabase', async () => {
        const db = createDatabase();
        mockWithDatabase(db);

        await expect(loadSeries()).resolves.toHaveLength(2);

        expect(withDatabase).toHaveBeenCalledWith(
            { readonly: true, fileMustExist: true },
            expect.any(Function),
        );
        expect(db.open).toBe(false);
    });

    it('closes the connection when the query fails', async () => {
        const db = new Database(':memory:');
        mockWithDatabase(db);

        await expect(loadSeries()).rejects.toThrow('no such table');
        expect(db.open).toBe(false);
    });
});

describe('cover loading', () => {
    it('loads and converts covers in series order', async () => {
        const sources = await embedSeriesCovers(serie, '/repository');

        expect(readFile).toHaveBeenNthCalledWith(
            1,
            resolve('/repository/public/covers/playlist/cover.webp'),
        );
        expect(readFile).toHaveBeenNthCalledWith(
            2,
            resolve('/repository/public/covers/video/cover.webp'),
        );
        expect(sources).toHaveLength(2);

        for (const source of sources) {
            expect(await sharp(source).metadata()).toMatchObject({
                format: 'png',
                width: 20,
                height: 30,
            });
        }
    });

    it('only loads the four covers used by the SVG', async () => {
        const games = Array.from({ length: 5 }, (_, id) => ({
            id,
            coverId: `cover-${id}`,
        }));

        await embedSeriesCovers({ ...serie, games }, '/repository');

        expect(readFile).toHaveBeenCalledTimes(4);
        expect(readFile).not.toHaveBeenCalledWith(
            resolve('/repository/public/covers/cover-4/cover.webp'),
        );
    });

    it.each([null, '', '../escape', 'a/b', 'a\\b'])(
        'reports invalid cover identifiers: %s',
        async coverId => {
            await expect(embedSeriesCovers({
                ...serie,
                games: [{ id: 7, coverId }],
            }, '/repository')).rejects.toThrow('Invalid cover identifier');

            expect(readFile).not.toHaveBeenCalled();
        },
    );

    it('adds series and game context when a cover cannot be read', async () => {
        const cause = new Error('ENOENT');
        vi.mocked(readFile).mockRejectedValue(cause);

        await expect(embedSeriesCovers(serie, '/repository'))
            .rejects.toMatchObject({
                message: expect.stringContaining(
                    'Cannot load cover for series 12, game 3:',
                ),
                cause,
            });
    });

    it('adds context when a source file is not a valid image', async () => {
        vi.mocked(readFile).mockImplementation(async filePath =>
            String(filePath) === resolve('/repository/public/covers/playlist/cover.webp')
                ? Buffer.from('not an image')
                : sourceWebp,
        );

        await expect(embedSeriesCovers(serie, '/repository'))
            .rejects.toThrow('Cannot load cover for series 12, game 3:');
    });
});

describe('cover writing', () => {
    it('writes the generated SVG to the series WebP path', async () => {
        await writeSeriesCover(serie, '/repository');

        const outputPath = resolve(
            '/repository/public/seriescovers/12/cover.webp',
        );
        const pngSources = await Promise.all(
            [sourceWebp, sourceWebp].map(source =>
                sharp(source).png().toBuffer(),
            ),
        );

        expect(mkdir).toHaveBeenCalledWith(dirname(outputPath), {
            recursive: true,
        });
        expect(convertBufferToWebp).toHaveBeenCalledWith(
            Buffer.from(generateSeriesSvg(serie.name, pngSources)),
            outputPath,
        );
    });

    it('writes an empty series without reading any covers', async () => {
        const emptySeries = { ...serie, games: [] };
        await writeSeriesCover(emptySeries, '/repository');

        expect(readFile).not.toHaveBeenCalled();
        expect(convertBufferToWebp).toHaveBeenCalledWith(
            Buffer.from(generateSeriesSvg(serie.name, [])),
            resolve('/repository/public/seriescovers/12/cover.webp'),
        );
    });

    it('rejects invalid series IDs before filesystem access', async () => {
        await expect(writeSeriesCover({ ...serie, id: 0 }, '/repository'))
            .rejects.toThrow('Invalid series ID');

        expect(readFile).not.toHaveBeenCalled();
        expect(mkdir).not.toHaveBeenCalled();
    });

    it('propagates directory creation failures', async () => {
        vi.mocked(mkdir).mockRejectedValue(new Error('Permission denied'));

        await expect(writeSeriesCover(serie, '/repository'))
            .rejects.toThrow('Permission denied');
        expect(convertBufferToWebp).not.toHaveBeenCalled();
    });

    it('preserves the conversion error as the cause', async () => {
        const cause = new Error('Conversion failed');
        vi.mocked(convertBufferToWebp).mockRejectedValue(cause);

        await expect(writeSeriesCover(serie, '/repository'))
            .rejects.toMatchObject({
                message: 'Cannot convert cover for series 12 (A & B)',
                cause,
            });
    });
});
