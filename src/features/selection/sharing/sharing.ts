import { isSelectionDocument } from '@/domain/selection/validation';
import type { SelectionDocument } from '@/domain/selection/types';

// Keep this format stable: existing shared URLs contain raw-DEFLATE-compressed JSON.
const SELECTION_COMPRESSION_FORMAT: CompressionFormat = 'deflate-raw';

async function transformBytes(
    inputBytes: Uint8Array<ArrayBuffer>,
    compressionStream: CompressionStream | DecompressionStream
): Promise<Uint8Array<ArrayBuffer>> {
    const transformedStream = new ReadableStream<BufferSource>({
        start(controller) {
            controller.enqueue(inputBytes);
            controller.close();
        },
    }).pipeThrough(compressionStream);

    return new Uint8Array(await new Response(transformedStream).arrayBuffer());
}

export const compress = (inputBytes: Uint8Array<ArrayBuffer>) =>
    transformBytes(inputBytes, new CompressionStream(SELECTION_COMPRESSION_FORMAT));

export const decompress = (compressedBytes: Uint8Array<ArrayBuffer>) =>
    transformBytes(compressedBytes, new DecompressionStream(SELECTION_COMPRESSION_FORMAT));

/** Encodes bytes as URL-safe Base64 without padding, matching the original sharing links. */
export const toBase64Url = (bytes: Uint8Array): string =>
    btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

/** Decodes URL-safe Base64 and rejects malformed or non-canonical representations. */
export function fromBase64Url(encodedValue: string): Uint8Array<ArrayBuffer> {
    if (!/^[A-Za-z0-9_-]+$/.test(encodedValue) || encodedValue.length % 4 === 1) {
        throw new Error('invalid');
    }

    const base64Value = encodedValue.replace(/-/g, '+').replace(/_/g, '/');
    const padding = '='.repeat((4 - encodedValue.length % 4) % 4);
    const decodedBytes = Uint8Array.from(atob(base64Value + padding), char => char.charCodeAt(0));

    if (toBase64Url(decodedBytes) !== encodedValue) throw new Error('invalid');
    return decodedBytes;
}

/** Serializes a validated selection without changing the existing shared-link format. */
export async function encodeSelection(selectionDocument: SelectionDocument): Promise<string> {
    if (!isSelectionDocument(selectionDocument)) throw new Error('invalid');

    const jsonBytes = new TextEncoder().encode(JSON.stringify(selectionDocument));
    const compressedBytes = await compress(jsonBytes);
    return toBase64Url(compressedBytes);
}

/**
 * Decodes the compressed URL payload. Invalid Base64, compression, UTF-8, JSON or
 * selection shapes return null so malformed shared links can be handled by the page.
 */
export async function decodeSelection(encodedEntries: string): Promise<SelectionDocument | null> {
    try {
        const compressedBytes = fromBase64Url(encodedEntries);
        const jsonBytes = await decompress(compressedBytes);
        const jsonText = new TextDecoder('utf-8', { fatal: true }).decode(jsonBytes);
        const parsedDocument: unknown = JSON.parse(jsonText);

        return isSelectionDocument(parsedDocument) ? parsedDocument : null;
    } catch {
        return null;
    }
}
