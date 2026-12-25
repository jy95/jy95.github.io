import { mkdtemp, readFile, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { generateSelectionData } from './generateSelectionData';

let root: string;
let output: string;
let paths: { games: string; backlog: string; dlcs: string; planning: string };

beforeEach(async () => {
    root = await mkdtemp(resolve(tmpdir(), 'selection-data-'));
    output = resolve(root, 'public/selection-data');
    paths = {
        games: resolve(root, 'games.json'),
        backlog: resolve(root, 'backlog.json'),
        dlcs: resolve(root, 'dlcs.json'),
        planning: resolve(root, 'planning.json'),
    };

    await Promise.all([
        writeFile(paths.games, JSON.stringify([
            { videoId: 'shared-id', title: 'Published', platform: 1, genres: [] },
        ])),
        writeFile(paths.backlog, JSON.stringify([
            { id: 42, title: 'Backlog item' },
        ])),
        writeFile(paths.dlcs, JSON.stringify([
            { id: 'group', game_title: 'Parent', dlcs: [
                { id: 1, videoId: 'shared-id', title: 'Expansion', platform: 1, genres: [] },
            ] },
        ])),
        writeFile(paths.planning, JSON.stringify([
            { playlistId: 'upcoming-id', title: 'Upcoming', platform: 1 },
        ])),
    ]);
});

afterEach(async () => rm(root, { recursive: true, force: true }));

it('writes one typed file per category and selection ID', async () => {
    await generateSelectionData(paths, output);

    const entries = await Promise.all([
        readFile(resolve(output, 'games/shared-id.json'), 'utf-8'),
        readFile(resolve(output, 'backlog/42.json'), 'utf-8'),
        readFile(resolve(output, 'dlcs/shared-id.json'), 'utf-8'),
        readFile(resolve(output, 'planning/upcoming-id.json'), 'utf-8'),
    ].map(async content => JSON.parse(await content)));

    expect(entries.map(entry => [entry.category, entry.selectionId])).toEqual([
        ['games', 'shared-id'],
        ['backlog', '42'],
        ['dlcs', 'shared-id'],
        ['planning', 'upcoming-id'],
    ]);
    expect(entries[0].game.title).toBe('Published');
    expect(entries[1].game.imagePath).toBe('/backlogcovers/42/cover.webp');
    expect(entries[2].game.title).toBe('Expansion');
    expect(entries[3].game.status).toBe('PENDING');
});

it('removes stale files before regenerating the selection resources', async () => {
    await mkdir(output, { recursive: true });
    await writeFile(resolve(output, 'stale.json'), '{}');

    await generateSelectionData(paths, output);

    await expect(readFile(resolve(output, 'stale.json'), 'utf-8')).rejects.toThrow();
});
