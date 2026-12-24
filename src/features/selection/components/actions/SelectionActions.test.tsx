import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import messages from '../../../../../messages/en.json';
import { SelectionActions } from './SelectionActions';
import * as sharing from '../../sharing/sharing';
import * as store from '../../storage/store';
import { emptySelection } from '@/domain/selection/operations';

vi.mock('@/i18n/routing', () => ({ getPathname: () => '/en/selection', Link: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a> }));

const document = { ...emptySelection(), games: ['visible', 'missing'], backlog: ['hidden'] };
const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
const nativeShare = Object.getOwnPropertyDescriptor(navigator, 'share');
const canShare = Object.getOwnPropertyDescriptor(navigator, 'canShare');

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard);
  else Reflect.deleteProperty(navigator, 'clipboard');
  if (nativeShare) Object.defineProperty(navigator, 'share', nativeShare);
  else Reflect.deleteProperty(navigator, 'share');
  if (canShare) Object.defineProperty(navigator, 'canShare', canShare);
  else Reflect.deleteProperty(navigator, 'canShare');
});

function mount() {
  render(<NextIntlClientProvider locale="en" messages={messages}><SelectionActions shared={false} document={document} personal={document} /></NextIntlClientProvider>);
}

function clickShare() {
  fireEvent.click(screen.getByRole('button', { name: messages.selection.share }));
}

function expectNoShareFeedback() {
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.queryByText(messages.selection.copied)).not.toBeInTheDocument();
  expect(screen.queryByText(messages.selection.compressionUnavailable)).not.toBeInTheDocument();
}

it('uses the native share sheet without an unnecessary clipboard write', async () => {
  const encode = vi.spyOn(sharing, 'encodeSelection').mockResolvedValue('encoded');
  const share = vi.fn().mockResolvedValue(undefined);
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'share', { configurable: true, value: share });
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  mount();

  clickShare();

  const url = new URL('/en/selection?entries=encoded', window.location.origin).toString();
  await waitFor(() => expect(share).toHaveBeenCalledExactlyOnceWith({ title: messages.selection.title, url }));
  expect(encode).toHaveBeenCalledWith(document);
  expect(writeText).not.toHaveBeenCalled();
  expectNoShareFeedback();
});

it('copies the URL when native sharing is unavailable', async () => {
  vi.spyOn(sharing, 'encodeSelection').mockResolvedValue('encoded');
  let finishCopy: () => void = () => { throw new Error('Clipboard has not started'); };
  const copying = new Promise<void>(resolve => { finishCopy = resolve; });
  const writeText = vi.fn().mockReturnValue(copying);
  Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  mount();

  clickShare();

  await waitFor(() => expect(writeText).toHaveBeenCalledExactlyOnceWith(new URL('/en/selection?entries=encoded', window.location.origin).toString()));
  await act(async () => {
    finishCopy();
    await copying;
  });
  await waitFor(() => expect(screen.getByText(messages.selection.copied)).toBeInTheDocument());
});

it.each([
  { error: new Error('share failed'), cancelled: false },
  { error: new DOMException('cancelled', 'AbortError'), cancelled: true },
])('handles native sharing failures and user cancellation', async ({ error, cancelled }) => {
  vi.spyOn(sharing, 'encodeSelection').mockResolvedValue('encoded');
  const share = vi.fn().mockRejectedValue(error);
  const writeText = vi.fn().mockResolvedValue(undefined);
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  Object.defineProperty(navigator, 'share', { configurable: true, value: share });
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  mount();

  clickShare();

  await waitFor(() => expect(share).toHaveBeenCalledExactlyOnceWith({
    title: messages.selection.title,
    url: new URL('/en/selection?entries=encoded', window.location.origin).toString(),
  }));
  if (cancelled) {
    await waitFor(() => expectNoShareFeedback());
    expect(log).not.toHaveBeenCalled();
  } else {
    await waitFor(() => expect(log).toHaveBeenCalledExactlyOnceWith('Failed to share selection:', error));
  }

  expect(writeText).not.toHaveBeenCalled();
  expectNoShareFeedback();
});

it('skips unavailable clipboard and invokes native sharing', async () => {
  vi.spyOn(sharing, 'encodeSelection').mockResolvedValue('encoded');
  const share = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'share', { configurable: true, value: share });
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
  mount();

  clickShare();

  await waitFor(() => expect(share).toHaveBeenCalledExactlyOnceWith({
    title: messages.selection.title,
    url: new URL('/en/selection?entries=encoded', window.location.origin).toString(),
  }));
  expectNoShareFeedback();
});

it('reports clipboard failures when native sharing is unavailable', async () => {
  vi.spyOn(sharing, 'encodeSelection').mockResolvedValue('encoded');
  const error = new Error('denied');
  const writeText = vi.fn().mockRejectedValue(error);
  const share = vi.fn();
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  mount();

  clickShare();

  await waitFor(() => expect(log).toHaveBeenCalledExactlyOnceWith('Failed to share selection:', error));
  expect(writeText).toHaveBeenCalledExactlyOnceWith(new URL('/en/selection?entries=encoded', window.location.origin).toString());
  expect(share).not.toHaveBeenCalled();
  expectNoShareFeedback();
});

it('rejects generation failure without browser API calls and recovers on retry', async () => {
  const error = new Error('failed');
  const encode = vi.spyOn(sharing, 'encodeSelection').mockRejectedValueOnce(error).mockResolvedValueOnce('new');
  const share = vi.fn().mockResolvedValue(undefined);
  const writeText = vi.fn().mockResolvedValue(undefined);
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  Object.defineProperty(navigator, 'share', { configurable: true, value: share });
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  mount();

  clickShare();

  await waitFor(() => expect(log).toHaveBeenCalledExactlyOnceWith('Failed to share selection:', error));
  expect(encode).toHaveBeenCalledOnce();
  expect(share).not.toHaveBeenCalled();
  expect(writeText).not.toHaveBeenCalled();
  expectNoShareFeedback();

  clickShare();

  const url = new URL('/en/selection?entries=new', window.location.origin).toString();
  await waitFor(() => expect(share).toHaveBeenCalledExactlyOnceWith({ title: messages.selection.title, url }));
  expect(writeText).not.toHaveBeenCalled();
  expect(encode).toHaveBeenNthCalledWith(1, document);
  expect(encode).toHaveBeenNthCalledWith(2, document);
  expectNoShareFeedback();
});

it('requires clear confirmation and resets failed feedback on reopening', async () => {
  const clear = vi.spyOn(store, 'clearSelection').mockReturnValue(false);
  mount();
  fireEvent.click(screen.getByRole('button', { name: messages.selection.clear }));
  expect(clear).not.toHaveBeenCalled();
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: messages.selection.clear }));
  expect(within(screen.getByRole('dialog')).getByText(messages.selection.storageUnavailable)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: messages.selection.cancel }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  fireEvent.click(screen.getByRole('button', { name: messages.selection.clear }));
  expect(screen.queryByText(messages.selection.storageUnavailable)).not.toBeInTheDocument();
  clear.mockReturnValue(true);
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: messages.selection.clear }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

it.each([false, true])('shows exactly one recovery clear action only for personal selections (shared=%s)', shared => {
  const empty = emptySelection();
  render(<NextIntlClientProvider locale="en" messages={messages}><SelectionActions shared={shared} invalid document={empty} personal={empty} /></NextIntlClientProvider>);
  expect(screen.queryAllByRole('button', { name: messages.selection.clear })).toHaveLength(shared ? 0 : 1);
});
