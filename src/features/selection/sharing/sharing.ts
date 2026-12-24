import { isSelectionDocument } from '@/domain/selection/validation';
import type { SelectionDocument } from '@/domain/selection/types';

const FORMAT: CompressionFormat = 'deflate-raw';

async function transform(
  input: Uint8Array<ArrayBuffer>,
  stream: CompressionStream | DecompressionStream
): Promise<Uint8Array<ArrayBuffer>> {
  const source = new ReadableStream<BufferSource>({
    start(controller) {
      controller.enqueue(input);
      controller.close();
    },
  }).pipeThrough(stream);

  return new Uint8Array(await new Response(source).arrayBuffer());
}

export const compress = (bytes: Uint8Array<ArrayBuffer>) =>
  transform(bytes, new CompressionStream(FORMAT));

export const decompress = (bytes: Uint8Array<ArrayBuffer>) =>
  transform(bytes, new DecompressionStream(FORMAT));

export const toBase64Url = (bytes: Uint8Array): string =>
  btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

export function fromBase64Url(value: string): Uint8Array<ArrayBuffer> {
  if (!/^[A-Za-z0-9_-]+$/.test(value) || value.length % 4 === 1) {
    throw new Error('invalid');
  }

  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padding = '='.repeat((4 - value.length % 4) % 4);
  const bytes = Uint8Array.from(atob(base64 + padding), char => char.charCodeAt(0));

  if (toBase64Url(bytes) !== value) throw new Error('invalid');
  return bytes;
}

/** The URL-safe, unpadded Base64 wrapper around a raw-DEFLATE JSON document is stable. */
export async function encodeSelection(document: SelectionDocument): Promise<string> {
  if (!isSelectionDocument(document)) throw new Error('invalid');

  const json = new TextEncoder().encode(JSON.stringify(document));
  return toBase64Url(await compress(json));
}

/** Returns null for malformed Base64, compressed data, UTF-8, JSON or document shapes. */
export async function decodeSelection(param: string): Promise<SelectionDocument | null> {
  try {
    const bytes = await decompress(fromBase64Url(param));
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    const value: unknown = JSON.parse(text);
    return isSelectionDocument(value) ? value : null;
  } catch {
    return null;
  }
}
