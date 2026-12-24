import { loadSelectionEntries } from './catalogue';
import * as data from '@/lib/gamesData';
import { emptySelection } from '@/domain/selection/operations';

import type { RawPublishedGame } from '@/lib/gamesData';
import type { SelectionDocument } from '@/domain/selection/types';

vi.mock('@/lib/gamesData', async original => ({
    ...await original<typeof import('@/lib/gamesData')>(),
    loadPublishedGames: vi.fn(),
    loadDlcGroups: vi.fn(),
    loadPlanningGames: vi.fn(),
    loadBacklogGames: vi.fn(),
}));

beforeEach(() => {
    vi.mocked(data.loadPublishedGames).mockResolvedValue([]);
    vi.mocked(data.loadDlcGroups).mockResolvedValue([]);
    vi.mocked(data.loadPlanningGames).mockResolvedValue([]);
    vi.mocked(data.loadBacklogGames).mockResolvedValue([]);
});

afterEach(() => vi.resetAllMocks());

const allCategories: SelectionDocument = {
    games: ['7'],
    backlog: ['7'],
    dlcs: ['7'],
    planning: ['7'],
};

it('returns only requested IDs in document order and keeps category collisions independent', async () => {
    const raw: RawPublishedGame = { videoId: '7', title: 'Published', platform: 1, genres: [] };
    vi.mocked(data.loadPublishedGames).mockResolvedValue([raw, { ...raw, title: 'Duplicate' }]);
    vi.mocked(data.loadDlcGroups).mockResolvedValue([{ id: 'group', game_title: 'Group', dlcs: [{ ...raw, id: 1 }] }]);
    vi.mocked(data.loadPlanningGames).mockResolvedValue([raw]);
    vi.mocked(data.loadBacklogGames).mockResolvedValue([{ id: 7, title: 'Waiting' }]);

    const entries = await loadSelectionEntries(allCategories);

    expect(entries.map(entry => [entry.category, entry.selectionId])).toEqual([
        ['games', '7'],
        ['backlog', '7'],
        ['dlcs', '7'],
        ['planning', '7'],
    ]);
    expect(entries[0].game.title).toBe('Published');
});

it('converts only requested records from a selected category', async () => {
    const selected: RawPublishedGame = { videoId: '7', title: 'Selected', platform: 1, genres: [] };
    const other: RawPublishedGame = { videoId: '8', title: 'Not selected', platform: 1, genres: [] };
    const convert = vi.spyOn(data, 'toPublishedGame');
    vi.mocked(data.loadPublishedGames).mockResolvedValue([other, selected]);

    const entries = await loadSelectionEntries({ ...emptySelection(), games: ['7'] });

    expect(entries).toHaveLength(1);
    expect(entries[0].selectionId).toBe('7');
    expect(convert).toHaveBeenCalledExactlyOnceWith(selected);
});

it('does not load category data that the selection does not use', async () => {
    const document = { ...emptySelection(), games: ['7'] };
    const raw: RawPublishedGame = { videoId: '7', title: 'Published', platform: 1, genres: [] };
    vi.mocked(data.loadPublishedGames).mockResolvedValue([raw]);

    expect(await loadSelectionEntries(document)).toHaveLength(1);
    expect(data.loadPublishedGames).toHaveBeenCalledOnce();
    expect(data.loadDlcGroups).not.toHaveBeenCalled();
    expect(data.loadPlanningGames).not.toHaveBeenCalled();
    expect(data.loadBacklogGames).not.toHaveBeenCalled();
});

it('does not load any category when the selection is empty', async () => {
    expect(await loadSelectionEntries(emptySelection())).toEqual([]);
    expect(data.loadPublishedGames).not.toHaveBeenCalled();
    expect(data.loadDlcGroups).not.toHaveBeenCalled();
    expect(data.loadPlanningGames).not.toHaveBeenCalled();
    expect(data.loadBacklogGames).not.toHaveBeenCalled();
});

it.each(['loadPublishedGames', 'loadDlcGroups', 'loadPlanningGames', 'loadBacklogGames'] as const)('propagates %s failures for requested categories', async loader => {
    vi.mocked(data[loader]).mockRejectedValue(new Error('failed'));
    const document = {
        ...emptySelection(),
        games: loader === 'loadPublishedGames' ? ['7'] : [],
        dlcs: loader === 'loadDlcGroups' ? ['7'] : [],
        planning: loader === 'loadPlanningGames' ? ['7'] : [],
        backlog: loader === 'loadBacklogGames' ? ['7'] : [],
    };
    await expect(loadSelectionEntries(document)).rejects.toThrow('failed');
});
