import { fetchSelectionEntries } from './selectionAPI';
import { emptySelection } from '@/domain/selection/operations';
import type { SelectionCategory, SelectionEntry, SelectionFileData } from '@/domain/selection/types';

function createGame(category: SelectionCategory, selectionId: string): SelectionFileData[SelectionCategory] {
    const game = {
        id: selectionId,
        title: selectionId,
        url: `https://www.youtube.com/watch?v=${selectionId}`,
        url_type: 'VIDEO' as const,
        imagePath: `/covers/${selectionId}/cover.webp`,
    };

    if (category === 'backlog') {
        return { id: selectionId, title: selectionId, imagePath: game.imagePath };
    }
    if (category === 'planning') {
        return { ...game, status: 'PENDING' };
    }
    return game;
}

function createEntry(category: SelectionCategory, selectionId: string): SelectionEntry {
    return {
        source: category === 'backlog' ? 'backlog' : category === 'planning' ? 'planning' : 'published',
        category,
        selectionId,
        game: createGame(category, selectionId),
    } as SelectionEntry;
}

function createResponse(status: number, body: unknown) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

afterEach(() => vi.unstubAllGlobals());

it('makes one request per selected entry and preserves document order', async () => {
    const document = {
        ...emptySelection(),
        games: ['game-2', 'game-1'],
        backlog: ['backlog-1'],
        dlcs: ['dlc-1'],
        planning: ['plan-1'],
    };
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        const [, category, id] = url.match(/catalog-data\/([^/]+)\/([^/]+)\.json$/) ?? [];
        return createResponse(
            200,
            createGame(category as SelectionCategory, decodeURIComponent(id ?? ''))
        );
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchSelectionEntries(document, { signal: new AbortController().signal });

    expect(fetchMock).toHaveBeenCalledTimes(5);
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([
        '/catalog-data/games/game-2.json',
        '/catalog-data/games/game-1.json',
        '/catalog-data/backlog/backlog-1.json',
        '/catalog-data/dlcs/dlc-1.json',
        '/catalog-data/planning/plan-1.json',
    ]);
    expect(result).toEqual({
        data: [
            createEntry('games', 'game-2'),
            createEntry('games', 'game-1'),
            createEntry('backlog', 'backlog-1'),
            createEntry('dlcs', 'dlc-1'),
            createEntry('planning', 'plan-1'),
        ],
    });
});

it('leaves 404 identifiers unresolved while returning the other fetched entries', async () => {
    const document = { ...emptySelection(), games: ['missing', 'available'] };
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) =>
        String(input).includes('/missing.json')
            ? createResponse(404, {})
            : createResponse(200, createGame('games', 'available'))
    ));

    const result = await fetchSelectionEntries(document, { signal: new AbortController().signal });

    expect(result).toEqual({ data: [createEntry('games', 'available')] });
});

it('returns an error after requesting every selected entry when a file fails', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) =>
        String(input).endsWith('/first.json')
            ? createResponse(503, 'unavailable')
            : createResponse(200, createGame('games', 'second'))
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchSelectionEntries(
        { ...emptySelection(), games: ['first', 'second'] },
        { signal: new AbortController().signal }
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result).toEqual({ error: { status: 503, data: '"unavailable"' } });
});

it('does not make requests for an empty selection', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchSelectionEntries(emptySelection(), {
        signal: new AbortController().signal,
    });

    expect(result).toEqual({ data: [] });
    expect(fetchMock).not.toHaveBeenCalled();
});

it('settles every individual request even when one network request rejects', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
        if (String(input).endsWith('/first.json')) throw new TypeError('Network unavailable');
        return createResponse(200, createGame('games', String(input).split('/').pop()?.replace('.json', '') ?? ''));
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchSelectionEntries(
        { ...emptySelection(), games: ['first', 'second', 'third'] },
        { signal: new AbortController().signal }
    );

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(result).toEqual({ error: { status: 'FETCH_ERROR', error: 'Network unavailable' } });
});
