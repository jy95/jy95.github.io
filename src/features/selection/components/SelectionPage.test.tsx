import { StrictMode } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import messages from '../../../../messages/en.json';
import SelectionPage from './SelectionPage';
import SelectionButton from './SelectionButton';
import * as sharing from '../sharing/sharing';
import { emptySelection } from '@/domain/selection/operations';
import { SELECTION_STORAGE_KEY, getSelectionSnapshot } from '../storage/store';
import type { SelectionDocument, SelectionEntry, SelectionGameEntry } from '@/domain/selection/types';

const selectionQuery = vi.hoisted(() => vi.fn());
vi.mock('@/redux/services/selectionAPI', () => ({ useGetSelectionEntriesQuery: selectionQuery }));
const navigation = vi.hoisted(() => ({ query: '', push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(navigation.query), usePathname: () => '/selection', useRouter: () => navigation }));
vi.mock('@/i18n/routing', () => ({
    useRouter: () => navigation,
    getPathname: () => '/en/selection',
    Link: ({ href, locale, children, ...props }: { href: string | { pathname: string; params: { id: string } }; locale?: string; children: React.ReactNode }) =>
        <a {...props} href={typeof href === 'string' ? href : `/${locale ?? 'en'}${href.pathname.replace('[id]', encodeURIComponent(href.params.id))}`}>{children}</a>,
}));
vi.mock('@/features/games/detail/GameDetailContent', () => ({ default: () => <div>Detail content</div> }));
const card = { id: 'same', title: 'Alpha', imagePath: '/cover.webp', url: 'https://youtube.com', url_type: 'VIDEO' as const };
const catalogue: SelectionGameEntry[] = [
    { source: 'published', category: 'games', selectionId: 'same', game: card },
    { source: 'published', category: 'dlcs', selectionId: 'same', game: { ...card, title: 'Expansion' } },
    { source: 'planning', category: 'planning', selectionId: 'same', game: { ...card, title: 'Upcoming', status: 'PENDING' } },
    { source: 'backlog', category: 'backlog', selectionId: 'same', game: { id: 'same', title: 'Waiting', imagePath: '/cover.webp' } },
];
const shared = { games: ['same', 'ghost'], dlcs: ['same'], planning: ['same'], backlog: ['same'] };
let queryEntries: SelectionEntry[] = catalogue;

function mount(entries = catalogue) {
    queryEntries = entries;
    return render(<NextIntlClientProvider locale="en" messages={messages}><SelectionPage /></NextIntlClientProvider>);
}
const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
const nativeShare = Object.getOwnPropertyDescriptor(navigator, 'share');
beforeEach(() => {
    navigation.query = '';
    localStorage.clear();
    queryEntries = catalogue;
    vi.clearAllMocks();
    selectionQuery.mockImplementation((document: SelectionDocument) => ({
        currentData: queryEntries.filter(entry => document[entry.category].includes(entry.selectionId)),
        isLoading: false,
        isFetching: false,
        isSuccess: true,
        isError: false,
        refetch: vi.fn(),
    }));
});
afterEach(() => {
    cleanup(); vi.restoreAllMocks(); localStorage.clear();
    if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard);
    else Reflect.deleteProperty(navigator, 'clipboard');
    if (nativeShare) Object.defineProperty(navigator, 'share', nativeShare);
    else Reflect.deleteProperty(navigator, 'share');
});
function choose(label: string, option: string) {
    fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
    fireEvent.click(screen.getByRole('option', { name: option }));
}
it('requests only the identifiers in the active selection', async () => {
    const document = { ...emptySelection(), games: ['same'], backlog: ['missing'] };
    localStorage.setItem(SELECTION_STORAGE_KEY, JSON.stringify(document));

    mount();
    await screen.findByRole('img', { name: 'Alpha' });

    const request = selectionQuery.mock.calls.find(([requested, options]) =>
        options?.skip === false && requested.games.includes('same')
    );

    expect(request?.[0]).toEqual(document);
    expect(request?.[1]).toEqual({ skip: false });
});

it('skips the selection API entirely when there are no selected identifiers', async () => {
    mount();
    await waitFor(() => expect(selectionQuery).toHaveBeenCalled());
    const [requested, options] = selectionQuery.mock.calls.at(-1) ?? [];
    expect(requested).toEqual(emptySelection());
    expect(options).toEqual({ skip: true });
});

it('keeps a selection saved by the previous version when the user edits and reloads the page', async () => {
    // This is the exact storage key and four-array JSON shape used before this refactor.
    const legacyStorageKey = 'gamespassionfr.selection.v1';
    const legacySelection = {
        games: ['same'],
        backlog: ['same'],
        dlcs: ['same'],
        planning: ['same'],
    };
    const originalStoredValue = JSON.stringify(legacySelection);
    localStorage.setItem(legacyStorageKey, originalStoredValue);

    const firstVisit = mount();
    for (const title of ['Alpha', 'Waiting', 'Expansion', 'Upcoming']) {
        await screen.findByRole('img', { name: title });
    }

    expect(localStorage.getItem(legacyStorageKey)).toBe(originalStoredValue);

    // Removing one item must preserve the other categories from the older document.
    fireEvent.click(screen.getByRole('button', { name: 'Remove Alpha from my selection' }));

    const updatedLegacySelection = {
        games: [],
        backlog: ['same'],
        dlcs: ['same'],
        planning: ['same'],
    };
    await waitFor(() => {
        expect(JSON.parse(localStorage.getItem(legacyStorageKey)!)).toEqual(updatedLegacySelection);
    });

    firstVisit.unmount();
    mount();

    for (const title of ['Waiting', 'Expansion', 'Upcoming']) {
        await screen.findByRole('img', { name: title });
    }
    expect(screen.queryByRole('img', { name: 'Alpha' })).not.toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(legacyStorageKey)!)).toEqual(updatedLegacySelection);
});

it('keeps saved IDs when the active catalogue request fails and offers a retry', async () => {
    const savedSelection = { ...emptySelection(), games: ['same', 'ghost'] };
    const originalStorageValue = JSON.stringify(savedSelection);
    localStorage.setItem(SELECTION_STORAGE_KEY, originalStorageValue);
    const retryRequest = vi.fn();

    selectionQuery.mockReturnValue({
        currentData: undefined,
        isLoading: false,
        isFetching: false,
        isSuccess: false,
        isError: true,
        refetch: retryRequest,
    });

    mount();

    expect(await screen.findByText(messages.common.errors.generic)).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Alpha' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: messages.common.errors.retry })).toBeInTheDocument();
    expect(localStorage.getItem(SELECTION_STORAGE_KEY)).toBe(originalStorageValue);
    expect(getSelectionSnapshot().document).toEqual(savedSelection);

    fireEvent.click(screen.getByRole('button', { name: messages.common.errors.retry }));
    expect(retryRequest).toHaveBeenCalledOnce();
    expect(localStorage.getItem(SELECTION_STORAGE_KEY)).toBe(originalStorageValue);
});

it('does not delete IDs while a request for the updated selection is pending', async () => {
    const initialSelection = { ...emptySelection(), games: ['same'] };
    localStorage.setItem(SELECTION_STORAGE_KEY, JSON.stringify(initialSelection));

    selectionQuery.mockImplementation((requested: SelectionDocument) => {
        if (requested.games.includes('new')) {
            return {
                currentData: undefined,
                isLoading: false,
                isFetching: true,
                isSuccess: false,
                isError: false,
                refetch: vi.fn(),
            };
        }

        return {
            currentData: catalogue.filter(entry => requested[entry.category].includes(entry.selectionId)),
            isLoading: false,
            isFetching: false,
            isSuccess: true,
            isError: false,
            refetch: vi.fn(),
        };
    });

    mount();
    await screen.findByRole('img', { name: 'Alpha' });

    render(
        <NextIntlClientProvider locale="en" messages={messages}>
            <SelectionButton id="new" category="games" title="New game" />
        </NextIntlClientProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add New game to my selection' }));

    await screen.findByRole('progressbar');

    const updatedSelection = { ...emptySelection(), games: ['same', 'new'] };
    expect(getSelectionSnapshot().document).toEqual(updatedSelection);
    expect(JSON.parse(localStorage.getItem(SELECTION_STORAGE_KEY)!)).toEqual(updatedSelection);
});

it('keeps invalid shared links from displaying or sharing personal selection', async () => {
    localStorage.setItem(SELECTION_STORAGE_KEY, JSON.stringify({ ...emptySelection(), games: ['same'] }));
    navigation.query = 'entries=!!!';
    const write = vi.spyOn(Storage.prototype, 'setItem');
    mount(); expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(await screen.findByText(messages.selection.invalid)).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Alpha' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: messages.selection.share })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: messages.selection.import })).not.toBeInTheDocument();
    expect(write).not.toHaveBeenCalled();
});
it('keeps every shared card and detail read-only, and explicitly merges the complete document', async () => {
    const personal = { ...emptySelection(), games: ['saved'], backlog: ['missing'] };
    localStorage.setItem(SELECTION_STORAGE_KEY, JSON.stringify(personal));
    navigation.query = `entries=${await sharing.encodeSelection(shared)}`;
    const write = vi.spyOn(Storage.prototype, 'setItem');
    mount(); await screen.findByRole('img', { name: 'Upcoming' });
    expect(screen.getByText('ghost')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove Unavailable item from my selection' })).not.toBeInTheDocument();
    for (const entry of catalogue) {
        expect(screen.queryByRole('button', { name: `Add ${entry.game.title} to my selection` })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: `Remove ${entry.game.title} from my selection` })).not.toBeInTheDocument();
    }
    for (const title of ['Waiting', 'Upcoming']) {
        fireEvent.click(screen.getByRole('img', { name: title }).closest('button')!);
        const dialog = await screen.findByRole('dialog');
        expect(within(dialog).queryByRole('button', { name: `Add ${title} to my selection` })).not.toBeInTheDocument();
        expect(within(dialog).queryByTestId('BookmarkBorderIcon')).not.toBeInTheDocument();
        expect(within(dialog).queryByTestId('BookmarkIcon')).not.toBeInTheDocument();
        fireEvent.click(within(dialog).getByRole('button', { name: messages.gameDetail.close }));
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    }
    expect(write).not.toHaveBeenCalled();
    choose(messages.selection.kinds, messages.selection.categories.games);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Alpha' } });
    fireEvent.click(screen.getByRole('button', { name: messages.selection.import }));
    expect(getSelectionSnapshot().document).toEqual({ ...shared, games: ['saved', 'same', 'ghost'], backlog: ['missing', 'same'] });
    expect(screen.getByRole('button', { name: messages.selection.imported })).toBeDisabled();
});
it('ignores stale asynchronous decode results after navigation', async () => {
    let resolve!: (document: typeof shared | null) => void;
    vi.spyOn(sharing, 'decodeSelection').mockImplementation(param => param === 'pending' ? new Promise(done => { resolve = done; }) : Promise.resolve(shared));
    navigation.query = 'entries=pending';
    const view = mount(); expect(screen.getByRole('progressbar')).toBeInTheDocument();
    navigation.query = 'entries=current';
    view.rerender(<NextIntlClientProvider locale="en" messages={messages}><SelectionPage /></NextIntlClientProvider>);
    await screen.findByRole('img', { name: 'Alpha' });
    await act(async () => resolve(null));
    expect(screen.queryByText(messages.selection.invalid)).not.toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Alpha' })).toBeInTheDocument();
});
it('keeps unavailable personal identifiers visible and lets the user remove them manually', async () => {
    const document = { ...emptySelection(), games: ['same', 'ghost'], dlcs: ['missing-dlc'] };
    localStorage.setItem(SELECTION_STORAGE_KEY, JSON.stringify(document));
    const write = vi.spyOn(Storage.prototype, 'setItem');
    mount([catalogue[0]]);

    expect(await screen.findByText('ghost')).toBeInTheDocument();
    expect(screen.getByText('missing-dlc')).toBeInTheDocument();
    expect(getSelectionSnapshot().document).toEqual(document);
    expect(write).not.toHaveBeenCalled();

    const removeButtons = screen.getAllByRole('button', { name: 'Remove Unavailable item from my selection' });
    fireEvent.click(removeButtons[0]);

    await waitFor(() => {
        expect(getSelectionSnapshot().document.games).toEqual(['same']);
    });
    expect(getSelectionSnapshot().document.dlcs).toEqual(['missing-dlc']);
    expect(screen.getByRole('button', { name: 'Remove Alpha from my selection' })).toBeInTheDocument();
});

it('reports storage write failures when manually removing an unavailable entry', () => {
    const document = { ...emptySelection(), games: ['same', 'ghost'] };
    localStorage.setItem(SELECTION_STORAGE_KEY, JSON.stringify(document));
    mount([catalogue[0]]);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });

    fireEvent.click(screen.getByRole('button', { name: 'Remove Unavailable item from my selection' }));

    expect(screen.getByText(messages.selection.storageUnavailable)).toBeInTheDocument();
    expect(getSelectionSnapshot().document).toEqual(document);
    expect(screen.getByText('ghost')).toBeInTheDocument();
});

it('keeps the clear dialog open when writing fails', async () => {
    localStorage.setItem(SELECTION_STORAGE_KEY, JSON.stringify({ ...emptySelection(), games: ['same'] }));
    mount(); fireEvent.click(screen.getByRole('button', { name: messages.selection.clear }));
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: messages.selection.clear }));
    expect(within(screen.getByRole('dialog')).getByText(messages.selection.storageUnavailable)).toBeInTheDocument();
    expect(getSelectionSnapshot().document.games).toEqual(['same']);
});
it('reports failed import without claiming it succeeded', async () => {
    navigation.query = `entries=${await sharing.encodeSelection(shared)}`;
    mount(); const button = await screen.findByRole('button', { name: messages.selection.import });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    fireEvent.click(button);
    expect(await screen.findAllByText(messages.selection.storageUnavailable)).not.toHaveLength(0);
    expect(button).toBeEnabled(); expect(getSelectionSnapshot().document).toEqual(emptySelection());
});

it('offers explicit recovery for invalid personal storage without silently overwriting it', async () => {
    localStorage.setItem(SELECTION_STORAGE_KEY, '{}');
    const write = vi.spyOn(Storage.prototype, 'setItem');
    mount();
    expect(screen.getByText(messages.selection.storageInvalid)).toBeInTheDocument();
    expect(write).not.toHaveBeenCalled();
    expect(localStorage.getItem(SELECTION_STORAGE_KEY)).toBe('{}');
    fireEvent.click(screen.getByRole('button', { name: messages.selection.clear }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: messages.selection.clear }));
    expect(getSelectionSnapshot().invalid).toBe(false);
    expect(JSON.parse(localStorage.getItem(SELECTION_STORAGE_KEY)!)).toEqual(emptySelection());
});
it('keeps personal category controls independent when identifiers collide', () => {
    localStorage.setItem(SELECTION_STORAGE_KEY, JSON.stringify({ ...emptySelection(), games: ['same'], dlcs: ['same'] }));
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Alpha from my selection' }));
    expect(getSelectionSnapshot().document).toEqual({ ...emptySelection(), dlcs: ['same'] });
    expect(screen.getByRole('button', { name: 'Remove Expansion from my selection' })).toHaveAttribute('aria-pressed', 'true');
});

it('restores personal document authority after leaving a shared selection', async () => {
    const personal = { ...emptySelection(), backlog: ['same', 'missing-personal'] };
    localStorage.setItem(SELECTION_STORAGE_KEY, JSON.stringify(personal));
    navigation.query = `entries=${await sharing.encodeSelection(shared)}`;
    const write = vi.spyOn(Storage.prototype, 'setItem');
    const view = mount();
    await screen.findByRole('img', { name: 'Alpha' });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(messages.selection.sharedTitle);
    expect(screen.getByText('ghost')).toBeInTheDocument();
    expect(screen.queryByText(/no longer available/)).not.toBeInTheDocument();
    expect(getSelectionSnapshot().document).toEqual(personal);
    expect(write).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Remove Unavailable item from my selection' })).not.toBeInTheDocument();

    navigation.query = '';
    view.rerender(<NextIntlClientProvider locale="en" messages={messages}><SelectionPage /></NextIntlClientProvider>);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(messages.selection.title);
    expect(screen.queryByRole('img', { name: 'Alpha' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Waiting from my selection' })).toBeInTheDocument();
    expect(screen.getByText('missing-personal')).toBeInTheDocument();
    expect(getSelectionSnapshot().document).toEqual({ ...emptySelection(), backlog: ['same', 'missing-personal'] });
});

it('synchronizes personal cards with catalogue selection controls', () => {
    localStorage.setItem(SELECTION_STORAGE_KEY, JSON.stringify({ ...emptySelection(), games: ['same'] }));
    mount();
    render(<NextIntlClientProvider locale="en" messages={messages}><SelectionButton id="same" category="games" title="Catalogue Alpha" /></NextIntlClientProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Remove Catalogue Alpha from my selection' }));
    expect(screen.queryByRole('img', { name: 'Alpha' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Catalogue Alpha to my selection' })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'Add Catalogue Alpha to my selection' }));
    expect(screen.getByRole('button', { name: 'Remove Alpha from my selection' })).toHaveAttribute('aria-pressed', 'true');
});

it('keeps unavailable entries visible in StrictMode without changing storage', () => {
    const document = { ...emptySelection(), games: ['same', 'ghost'] };
    localStorage.setItem(SELECTION_STORAGE_KEY, JSON.stringify(document));
    render(
        <StrictMode>
            <NextIntlClientProvider locale="en" messages={messages}>
                <SelectionPage />
            </NextIntlClientProvider>
        </StrictMode>
    );

    expect(getSelectionSnapshot().document).toEqual(document);
    expect(screen.getByText('ghost')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Unavailable item from my selection' })).toBeInTheDocument();
});
