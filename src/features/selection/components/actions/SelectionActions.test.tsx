import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import messages from '../../../../../messages/en.json';
import { emptySelection } from '@/domain/selection/operations';
import * as sharing from '../../sharing/sharing';
import * as store from '../../storage/store';
import { SelectionActions } from './SelectionActions';

vi.mock('@/i18n/routing', () => ({
    getPathname: () => '/en/selection',
    Link: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
}));

const selectionDocument = {
    ...emptySelection(),
    games: ['visible', 'missing'],
    backlog: ['hidden'],
};

const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
const originalNativeShare = Object.getOwnPropertyDescriptor(navigator, 'share');

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();

    if (originalClipboard) Object.defineProperty(navigator, 'clipboard', originalClipboard);
    else Reflect.deleteProperty(navigator, 'clipboard');

    if (originalNativeShare) Object.defineProperty(navigator, 'share', originalNativeShare);
    else Reflect.deleteProperty(navigator, 'share');
});

function renderSelectionActions() {
    render(
        <NextIntlClientProvider locale="en" messages={messages}>
            <SelectionActions
                shared={false}
                document={selectionDocument}
                personal={selectionDocument}
            />
        </NextIntlClientProvider>
    );
}

function clickShareButton() {
    fireEvent.click(screen.getByRole('button', { name: messages.selection.share }));
}

function expectNoErrorFeedback() {
    const alert = screen.queryByRole('alert');

    // The successful clipboard Snackbar also has role="alert"; only error feedback is forbidden.
    expect(alert === null || alert.textContent === messages.selection.copied).toBe(true);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText(messages.selection.compressionUnavailable)).not.toBeInTheDocument();
}

function expectedShareUrl(encodedEntries = 'encoded') {
    return new URL(
        `/en/selection?entries=${encodedEntries}`,
        window.location.origin
    ).toString();
}

it('writes to the clipboard and opens native sharing when both are available', async () => {
    const encode = vi.spyOn(sharing, 'encodeSelection').mockResolvedValue('encoded');
    const nativeShare = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn().mockResolvedValue(undefined);

    Object.defineProperty(navigator, 'share', { configurable: true, value: nativeShare });
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    renderSelectionActions();

    clickShareButton();

    await waitFor(() => {
        expect(writeText).toHaveBeenCalledExactlyOnceWith(expectedShareUrl());
        expect(nativeShare).toHaveBeenCalledExactlyOnceWith({
            title: messages.selection.title,
            url: expectedShareUrl(),
        });
        expect(screen.getByText(messages.selection.copied)).toBeInTheDocument();
    });

    expect(encode).toHaveBeenCalledExactlyOnceWith(selectionDocument);
    expectNoErrorFeedback();
});

it('still shares natively when clipboard access is unavailable', async () => {
    vi.spyOn(sharing, 'encodeSelection').mockResolvedValue('encoded');
    const nativeShare = vi.fn().mockResolvedValue(undefined);

    Object.defineProperty(navigator, 'share', { configurable: true, value: nativeShare });
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
    renderSelectionActions();

    clickShareButton();

    await waitFor(() => {
        expect(nativeShare).toHaveBeenCalledExactlyOnceWith({
            title: messages.selection.title,
            url: expectedShareUrl(),
        });
    });

    expect(screen.queryByText(messages.selection.copied)).not.toBeInTheDocument();
    expectNoErrorFeedback();
});

it('still shares natively when the clipboard rejects the write', async () => {
    vi.spyOn(sharing, 'encodeSelection').mockResolvedValue('encoded');
    const clipboardError = new Error('clipboard permission denied');
    const writeText = vi.fn().mockRejectedValue(clipboardError);
    const nativeShare = vi.fn().mockResolvedValue(undefined);

    Object.defineProperty(navigator, 'share', { configurable: true, value: nativeShare });
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    renderSelectionActions();

    clickShareButton();

    await waitFor(() => {
        expect(writeText).toHaveBeenCalledExactlyOnceWith(expectedShareUrl());
        expect(nativeShare).toHaveBeenCalledExactlyOnceWith({
            title: messages.selection.title,
            url: expectedShareUrl(),
        });
    });

    expect(screen.queryByText(messages.selection.copied)).not.toBeInTheDocument();
    expectNoErrorFeedback();
});

it('keeps the copied confirmation when native sharing is unavailable', async () => {
    vi.spyOn(sharing, 'encodeSelection').mockResolvedValue('encoded');
    const writeText = vi.fn().mockResolvedValue(undefined);

    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    renderSelectionActions();

    clickShareButton();

    await waitFor(() => {
        expect(writeText).toHaveBeenCalledExactlyOnceWith(expectedShareUrl());
        expect(screen.getByText(messages.selection.copied)).toBeInTheDocument();
    });

    expectNoErrorFeedback();
});

it.each([
    { error: new Error('share failed'), cancelled: false },
    { error: new DOMException('cancelled', 'AbortError'), cancelled: true },
])('handles native share failures and user cancellation', async ({ error, cancelled }) => {
    vi.spyOn(sharing, 'encodeSelection').mockResolvedValue('encoded');
    const nativeShare = vi.fn().mockRejectedValue(error);
    const writeText = vi.fn().mockResolvedValue(undefined);
    const logError = vi.spyOn(console, 'error').mockImplementation(() => {});

    Object.defineProperty(navigator, 'share', { configurable: true, value: nativeShare });
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    renderSelectionActions();

    clickShareButton();

    await waitFor(() => {
        expect(writeText).toHaveBeenCalledExactlyOnceWith(expectedShareUrl());
        expect(nativeShare).toHaveBeenCalledExactlyOnceWith({
            title: messages.selection.title,
            url: expectedShareUrl(),
        });
        expect(screen.getByText(messages.selection.copied)).toBeInTheDocument();
    });

    if (cancelled) {
        expect(logError).not.toHaveBeenCalled();
    } else {
        await waitFor(() => {
            expect(logError).toHaveBeenCalledExactlyOnceWith('Failed to share selection:', error);
        });
    }

    expectNoErrorFeedback();
});

it('reports encoding failures and remains usable for a later attempt', async () => {
    const encodingError = new Error('encoding failed');
    const encode = vi.spyOn(sharing, 'encodeSelection')
        .mockRejectedValueOnce(encodingError)
        .mockResolvedValueOnce('retry');
    const nativeShare = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn().mockResolvedValue(undefined);
    const logError = vi.spyOn(console, 'error').mockImplementation(() => {});

    Object.defineProperty(navigator, 'share', { configurable: true, value: nativeShare });
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    renderSelectionActions();

    clickShareButton();

    await waitFor(() => {
        expect(logError).toHaveBeenCalledExactlyOnceWith('Failed to share selection:', encodingError);
    });
    expect(nativeShare).not.toHaveBeenCalled();
    expect(writeText).not.toHaveBeenCalled();

    clickShareButton();

    await waitFor(() => {
        expect(writeText).toHaveBeenCalledExactlyOnceWith(expectedShareUrl('retry'));
        expect(nativeShare).toHaveBeenCalledExactlyOnceWith({
            title: messages.selection.title,
            url: expectedShareUrl('retry'),
        });
        expect(screen.getByText(messages.selection.copied)).toBeInTheDocument();
    });

    expect(encode).toHaveBeenNthCalledWith(1, selectionDocument);
    expect(encode).toHaveBeenNthCalledWith(2, selectionDocument);
    expectNoErrorFeedback();
});

it('requires clear confirmation and resets failed feedback on reopening', async () => {
    const clearSelection = vi.spyOn(store, 'clearSelection').mockReturnValue(false);
    renderSelectionActions();

    fireEvent.click(screen.getByRole('button', { name: messages.selection.clear }));
    expect(clearSelection).not.toHaveBeenCalled();

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: messages.selection.clear }));
    expect(within(screen.getByRole('dialog')).getByText(messages.selection.storageUnavailable)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: messages.selection.cancel }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: messages.selection.clear }));
    expect(screen.queryByText(messages.selection.storageUnavailable)).not.toBeInTheDocument();

    clearSelection.mockReturnValue(true);
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: messages.selection.clear }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

it.each([false, true])('shows recovery clear only for personal selections (shared=%s)', shared => {
    const emptyDocument = emptySelection();

    render(
        <NextIntlClientProvider locale="en" messages={messages}>
            <SelectionActions shared={shared} invalid document={emptyDocument} personal={emptyDocument} />
        </NextIntlClientProvider>
    );

    expect(screen.queryAllByRole('button', { name: messages.selection.clear })).toHaveLength(shared ? 0 : 1);
});
