import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { makeStore } from '@/redux/Store';
import { Provider } from 'react-redux';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stubRtkFetch, calledUrl } from '@/test/mocks/rtkFetch';
import en from '../../../../messages/en.json';
import fr from '../../../../messages/fr.json';
import { getSelectionSnapshot } from '@/features/selection/storage/store';
import type { CardGame } from '@/domain/games';
import type { BacklogEntry, GameDetailsResource, GameDetailsResponse, PlanningEntry } from '@/domain/games/details';

const { back, replace, push, notFound } = vi.hoisted(() => ({
    back: vi.fn(), replace: vi.fn(), push: vi.fn(), notFound: vi.fn(),
}));
vi.mock('next/navigation', () => ({ notFound }));
vi.mock('@/i18n/routing', () => ({ useRouter: () => ({ back, replace, push }) }));
vi.mock('next/image', () => ({ default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} /> }));
vi.mock('@/features/games/detail/VoteSection', () => ({ default: ({ slug }: { slug: string }) => <div>Vote:{slug}</div> }));
vi.mock('@/features/games/components/RelatedGames', () => ({ default: ({ gameId }: { gameId: string }) => <div>Related:{gameId}</div> }));

const fetchMock = stubRtkFetch();
const { api } = await import('@/redux/services/api');
const { default: GameDetailPage } = await import('@/features/games/detail/ResourceGameDetailPage');
const game: CardGame = {
    id: 'PL123', title: 'Published game', imagePath: '/covers/PL123/cover.webp',
    url: 'https://www.youtube.com/playlist?list=PL123', url_type: 'PLAYLIST',
    genres: [1], releaseDate: '2019-01-01',
};
const dlcs: CardGame[] = [
    { id: 'XGEgNG67oXA', title: "Harley Quinn's Revenge", imagePath: '/covers/XGEgNG67oXA/cover.webp', url: 'https://www.youtube.com/watch?v=XGEgNG67oXA', url_type: 'VIDEO', duration: '01:12:35', platform: 1 },
    { id: 'dlc-playlist', title: 'Playlist DLC', imagePath: '/covers/dlc-playlist/dlc.webp', url: 'https://www.youtube.com/playlist?list=dlc-playlist', url_type: 'PLAYLIST' },
];
const planned: PlanningEntry = { ...game, id: 'upcoming', title: 'Planned game', availableAt: '2099-01-01', status: 'PENDING' };
const backlog: BacklogEntry = { id: '42', title: 'Backlog game', imagePath: '/backlogcovers/42/cover.webp', notes: 'My notes', hltb_main: '10:00:00' };
let store: ReturnType<typeof makeStore>;
let failedStatus: number | undefined;
function respond(request: Request) {
    const pathname = new URL(request.url).pathname;
    if (pathname === '/api/platforms') {
        return new Response(JSON.stringify([{ id: 1, name: 'PC' }]));
    }
    const endpoints: Record<GameDetailsResource, string> = {
        games: '/api/games/',
        dlcs: '/api/dlcs/items/',
        planning: '/api/planning/',
        backlog: '/api/backlog/',
    };
    const resource = (Object.keys(endpoints) as GameDetailsResource[]).find(key => pathname.startsWith(endpoints[key]));
    if (!resource) return new Response('{}', { status: 404 });
    const id = decodeURIComponent(pathname.slice(endpoints[resource].length));
    if (failedStatus) return new Response('{}', { status: failedStatus });
    const dlc = dlcs.find(item => item.id === id);
    const data: GameDetailsResponse | undefined =
        resource === 'games' && id === game.id ? { source: 'published', game }
            : resource === 'dlcs' && dlc ? { source: 'published', category: 'dlcs', game: dlc }
                : resource === 'planning' && id === planned.id ? { source: 'planning', game: planned }
                    : resource === 'backlog' && id === backlog.id ? { source: 'backlog', game: backlog }
                        : undefined;
    if (!data) return new Response('{}', { status: 404 });
    return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
}
async function show(id: string, resource: GameDetailsResource, locale: 'en' | 'fr' = 'en') {
    const params = Promise.resolve({ id });
    await act(async () => {
        render(<Provider store={store}><NextIntlClientProvider locale={locale} messages={locale === 'fr' ? fr : en} timeZone="UTC">
            <GameDetailPage params={params} resource={resource} />
        </NextIntlClientProvider></Provider>);
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    failedStatus = undefined;
    fetchMock.mockImplementation(respond);
    store = makeStore();
});
afterEach(() => { cleanup(); store.dispatch(api.util.resetApiState()); vi.restoreAllMocks(); });

describe('canonical game detail page', () => {
    it.each(['en', 'fr'] as const)('loads a published string ID directly with translated actions in %s', async (locale) => {
        await show(game.id, 'games', locale);
        expect(await screen.findByRole('heading', { name: game.title, level: 1 })).toBeInTheDocument();
        expect(screen.getByAltText(game.title)).toBeInTheDocument();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(screen.getByText(`Related:${game.id}`)).toBeInTheDocument();
        expect(screen.queryByText(`Vote:${game.id}`)).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: locale === 'fr' ? 'Voir le jeu' : 'Watch the game' }));
        expect(push).toHaveBeenCalledWith({ pathname: '/playlist/[id]', params: { id: game.id } });
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(calledUrl(fetchMock).pathname).toBe(`/api/games/${game.id}`);
        expect(calledUrl(fetchMock).search).toBe('');
    });

    it.each(dlcs)('loads DLC $id with one detail request and preserves its published watch action', async (dlc) => {
        await show(dlc.id, 'dlcs');
        expect(await screen.findByRole('heading', { name: dlc.title, level: 1 })).toBeInTheDocument();
        expect(screen.getByAltText(dlc.title)).toHaveAttribute('src', dlc.imagePath);
        expect(screen.getByText(`Related:${dlc.id}`)).toBeInTheDocument();
        expect(screen.queryByText(/^Vote:/)).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Watch the game' }));
        expect(push).toHaveBeenCalledWith({ pathname: dlc.url_type === 'VIDEO' ? '/video/[id]' : '/playlist/[id]', params: { id: dlc.id } });
        if (dlc.platform !== undefined) {
            const platformChip = await screen.findByRole('button', { name: 'PC' });
            expect(platformChip).toHaveAttribute('aria-label', 'PC');
            expect(platformChip.querySelectorAll('svg')).toHaveLength(1);
            expect(platformChip.querySelector('svg')).toHaveClass('MuiSvgIcon-root');
            expect(platformChip).toHaveTextContent(/^$/);
            expect(screen.queryByText('PC')).not.toBeInTheDocument();
            expect(platformChip).not.toContainElement(screen.getByTestId('GamepadIcon'));
        }
        expect(fetchMock).toHaveBeenCalledTimes(dlc.platform !== undefined ? 2 : 1);
        expect(calledUrl(fetchMock).pathname).toBe(`/api/dlcs/items/${dlc.id}`);
        expect(calledUrl(fetchMock).search).toBe('');
        expect(notFound).not.toHaveBeenCalled();
    });

    it('resolves planning entries with one request and preserves related games', async () => {
        await show(planned.id, 'planning');
        expect(await screen.findByRole('heading', { name: planned.title })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Watch the game' })).not.toBeInTheDocument();
        expect(screen.getByText(`Related:${planned.id}`)).toBeInTheDocument();
        expect(screen.queryByText(`Vote:${planned.id}`)).not.toBeInTheDocument();
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(calledUrl(fetchMock).pathname).toBe(`/api/planning/${planned.id}`);
    });

    it('does not offer watch for a planning source even when its date is in the past', async () => {
        fetchMock.mockImplementation(() => new Response(JSON.stringify({ source: 'planning', game: { ...planned, availableAt: '2020-01-01' } })));
        await show(planned.id, 'planning');
        expect(await screen.findByRole('heading', { name: planned.title })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Watch the game' })).not.toBeInTheDocument();
    });

    it('resolves numeric-string backlog IDs and renders their durations and vote section', async () => {
        await show(backlog.id, 'backlog');
        expect(await screen.findByRole('heading', { name: backlog.title })).toBeInTheDocument();
        expect(screen.getByText('10 hours')).toBeInTheDocument();
        expect(screen.getByText(`Vote:${backlog.id}`)).toBeInTheDocument();
        expect(screen.queryByText(`Related:${backlog.id}`)).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Watch the game' })).not.toBeInTheDocument();
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(calledUrl(fetchMock).pathname).toBe(`/api/backlog/${backlog.id}`);
    });

    it.each([
        [game.id, game.title, 'games'],
        [dlcs[0].id, dlcs[0].title, 'dlcs'],
        [planned.id, planned.title, 'planning'],
        [backlog.id, backlog.title, 'backlog'],
    ] as const)('selects %s (%s) in its resolved %s category', async (id, title, category) => {
        window.localStorage.clear();
        await show(id, category);
        fireEvent.click(await screen.findByRole('button', { name: `Add ${title} to my selection` }));
        expect(getSelectionSnapshot().document[category]).toContain(id);
    });

    it('encodes string IDs in the single detail request', async () => {
        const id = 'video/with ?query#fragment%';
        fetchMock.mockImplementation(() => new Response(JSON.stringify({ source: 'published', game: { ...game, id } })));
        await show(id, 'games');
        expect(await screen.findByRole('heading', { name: game.title })).toBeInTheDocument();
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(calledUrl(fetchMock).pathname).toBe(`/api/games/${encodeURIComponent(id)}`);
        expect(calledUrl(fetchMock).search).toBe('');
    });

    it('renders loading while a query is pending', async () => {
        fetchMock.mockImplementation(() => new Promise(() => {}));
        await show(game.id, 'games');
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(notFound).not.toHaveBeenCalled();
    });

    it('uses the existing not-found boundary for HTTP 404', async () => {
        await show('unknown', 'games');
        await waitFor(() => expect(notFound).toHaveBeenCalled());
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(screen.queryByRole('button', { name: en.common.errors.retry })).not.toBeInTheDocument();
    });

    it.each([400, 403, 500, 503])('shows a retryable error for HTTP %s instead of treating a failure as a missing game', async (status) => {
        failedStatus = status;
        await show(backlog.id, 'backlog');
        const retry = await screen.findByRole('button', { name: en.common.errors.retry });
        expect(notFound).not.toHaveBeenCalled();
        failedStatus = undefined;
        fireEvent.click(retry);
        expect(await screen.findByRole('heading', { name: backlog.title })).toBeInTheDocument();
        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(calledUrl(fetchMock, 1).pathname).toBe(`/api/backlog/${backlog.id}`);
    });

    it('allows retrying a network failure rather than showing not found', async () => {
        fetchMock.mockRejectedValue(new TypeError('Network unavailable'));
        await show(game.id, 'games');
        const retry = await screen.findByRole('button', { name: en.common.errors.retry });
        expect(notFound).not.toHaveBeenCalled();
        fetchMock.mockImplementation(respond);
        fireEvent.click(retry);
        expect(await screen.findByRole('heading', { name: game.title })).toBeInTheDocument();
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('goes back using the existing router when browser history exists', async () => {
        vi.spyOn(window.history, 'length', 'get').mockReturnValue(2);
        await show(game.id, 'games');
        fireEvent.click(await screen.findByRole('button', { name: 'Back' }));
        expect(back).toHaveBeenCalledOnce();
        expect(replace).not.toHaveBeenCalled();
    });

    it('returns a direct visitor without history to the matching catalogue', async () => {
        vi.spyOn(window.history, 'length', 'get').mockReturnValue(1);
        await show(game.id, 'games', 'fr');
        fireEvent.click(await screen.findByRole('button', { name: 'Retour' }));
        expect(replace).toHaveBeenCalledWith('/games');
        expect(back).not.toHaveBeenCalled();
    });

    it('returns an individual DLC detail visitor without history to the DLC catalogue', async () => {
        vi.spyOn(window.history, 'length', 'get').mockReturnValue(1);
        await show(dlcs[0].id, 'dlcs', 'fr');
        fireEvent.click(await screen.findByRole('button', { name: 'Retour' }));
        expect(replace).toHaveBeenCalledWith('/dlcs');
        expect(back).not.toHaveBeenCalled();
    });
});
