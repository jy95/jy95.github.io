const DEFAULT_USER_AGENT =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

export interface DownloadImageOptions {
    /** Request timeout in milliseconds. Defaults to 10000ms (10s). */
    timeoutMs?: number;
    /** Custom User-Agent header string. Defaults to `DEFAULT_USER_AGENT`. */
    userAgent?: string;
}

export interface DownloadedImage {
    /** The raw binary buffer of the downloaded image. */
    buffer: Buffer;
    /** The MIME type of the image (e.g., 'image/png'), or `undefined` if header is missing. */
    contentType?: string;
}

/**
 * Downloads an image via `fetch` with configurable timeout and User-Agent headers,
 * returning its raw bytes and Content-Type (excluding any charset parameter).
 *
 * Centralizes logic previously duplicated between `add-cover.ts` and
 * `backlog-cover-downloader.ts`.
 *
 * @param url - The direct URL of the image to download.
 * @param options - Configuration options for the fetch request.
 * @param options.timeoutMs - Time in milliseconds before the request aborts.
 * @param options.userAgent - The User-Agent string sent with the request headers.
 * @returns A promise that resolves to an object containing the image `buffer` and `contentType` (undefined if missing).
 * @throws {Error} If the HTTP response status is not OK (200-299).
 * @throws {DOMException} If the request exceeds the configured timeout (`TimeoutError`).
 */
export async function downloadImageBuffer(
    url: string,
    { timeoutMs = 10_000, userAgent = DEFAULT_USER_AGENT }: DownloadImageOptions = {}
): Promise<DownloadedImage> {

    const response = await fetch(url, {
        headers: { 'User-Agent': userAgent },
        signal: AbortSignal.timeout(timeoutMs),
    });

    if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
    }

    const contentType = response.headers.get('content-type');
    const cleanContentType = contentType?.split(';', 1)[0].trim().toLowerCase();
    const bufferContent = await response.arrayBuffer();

    return {
        buffer: Buffer.from(bufferContent),
        contentType: cleanContentType,
    };
}