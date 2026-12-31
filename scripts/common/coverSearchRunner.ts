import { mkdir, readdir, rename, unlink } from 'node:fs/promises';
import path from 'node:path';
import { imageSearch, closeBrowser } from 'imgsearch-api';
import { sleep, randomDelay } from './delay';
import { downloadImageBuffer } from './imageDownload';
import { convertBufferToWebp } from './imageConvert';

const COVER_FILE_NAME = 'cover.webp';
const COVER_FILE_PATTERN = /^cover\.(?:webp|png|jpe?g|gif|avif|bmp|svg)$/i;

export interface CoverSearchItem {
    /** Unique identifier for the item (used as directory name). */
    id: string | number;
    /** Human-readable label used for logging purposes. */
    label: string;
    /** Search query string sent to the image search engines. */
    searchQuery: string;
}

export interface CoverSearchOptions {
    /** Base destination folder path where item subdirectories are located or created. */
    outputRoot: string;
    /** Min and max delay in milliseconds between processing consecutive items. Defaults to \`[1000, 2000]\`. */
    delayRangeMs?: [number, number];
    /** Search engines to query. Defaults to \`['bing', 'ddg']\`. */
    searchEngines?: ('bing' | 'ddg' | 'yandex' | 'google')[];
    /** Maximum number of search results to fetch per item query. Defaults to \`5\`. */
    resultsPerSearch?: number;
}

type ResolvedCoverSearchOptions = Required<CoverSearchOptions>;

/**
 * Searches for missing cover images, downloads the first result and saves it as \`cover.webp\`.
 *
 * Items that already contain a \`cover.*\` file are skipped. A randomized delay is applied
 * after each item that needs a search.
 *
 * Used by \`backlog-cover-downloader.ts\` and \`company-logo-downloader.ts\`.
 *
 * @param items - Items containing search queries and identification data.
 * @param options - Output path, delay and search settings.
 * @returns A promise that resolves when all items have been processed and the browser is closed.
 */
export async function syncCoversBySearch(items: CoverSearchItem[], options: CoverSearchOptions): Promise<void> {
    const settings: ResolvedCoverSearchOptions = {
        outputRoot: options.outputRoot,
        delayRangeMs: options.delayRangeMs ?? [1000, 2000],
        searchEngines: options.searchEngines ?? ['bing', 'ddg'],
        resultsPerSearch: options.resultsPerSearch ?? 5,
    };

    console.log(\`🚀 Starting cover fetch for \${items.length} items...\`);

    try {
        for (const item of items) {
            await processItem(item, settings);
        }
    } finally {
        await closeBrowser();
    }

    console.log('\\n✨ Done!');
}

/** Processes one item: skip an existing cover, or search and save a new one. */
async function processItem(item: CoverSearchItem, options: ResolvedCoverSearchOptions): Promise<void> {
    const itemDir = path.join(options.outputRoot, String(item.id));

    if (await hasCover(itemDir)) {
        console.log(\`⏩ [\${item.id}] \${item.label} (Already exists)\`);
    } else {
        await searchAndSaveCover(item, itemDir, options);
        await waitBeforeNextItem(options.delayRangeMs);
    }
}

/** Checks whether the item directory already contains a supported cover file. */
async function hasCover(itemDir: string): Promise<boolean> {
    let files: string[];

    try {
        files = await readdir(itemDir);
    } catch (error: unknown) {
        if (isMissingFileError(error)) return false;
        throw error;
    }

    return files.some((file) => COVER_FILE_PATTERN.test(file));
}

/** Searches for one image and saves the first result when one is available. */
async function searchAndSaveCover(
    item: CoverSearchItem,
    itemDir: string,
    options: ResolvedCoverSearchOptions
): Promise<void> {
    console.log(\`🔍 Searching: "\${item.searchQuery}"\`);

    try {
        const results = await imageSearch(item.searchQuery, {
            engines: options.searchEngines,
            n: options.resultsPerSearch,
        });
        const imageUrl = results[0];

        if (!imageUrl) {
            console.log(\`    ⚠️ No image found for: \${item.label} (\${item.id})\`);
        } else {
            console.log(\`    🔗 Image found: \${imageUrl}\`);
            const savedFileName = await downloadAndConvertCover(imageUrl, itemDir);

            if (savedFileName) {
                console.log(\`    ✅ Saved: \${item.id}/\${savedFileName}\`);
            }
        }
    } catch (error: unknown) {
        console.error(\`    ❌ Search error: \${getErrorMessage(error)}\`);
    }
}

/** Applies the configured throttle delay before processing the next item. */
async function waitBeforeNextItem([minimum, maximum]: [number, number]): Promise<void> {
    const delay = randomDelay(minimum, maximum);
    console.log(\`    ⏳ Waiting \${delay} ms...\`);
    await sleep(delay);
}

/**
 * Downloads and converts an image, then moves the temporary file into its final location.
 * Failed downloads or conversions are logged and their temporary files are removed.
 */
async function downloadAndConvertCover(url: string, targetDir: string): Promise<string | null> {
    const coverPath = path.join(targetDir, COVER_FILE_NAME);
    const temporaryPath = \`\${coverPath}.tmp\`;

    await mkdir(targetDir, { recursive: true });

    try {
        const { buffer } = await downloadImageBuffer(url);
        await convertBufferToWebp(buffer, temporaryPath);
        await rename(temporaryPath, coverPath);

        return COVER_FILE_NAME;
    } catch (error: unknown) {
        await removeTemporaryFile(temporaryPath);
        console.error(\`      ❌ Download error: \${getErrorMessage(error)}\`);
        return null;
    }
}

/** Removes a temporary file, ignoring the case where it was never created. */
async function removeTemporaryFile(filePath: string): Promise<void> {
    try {
        await unlink(filePath);
    } catch (error: unknown) {
        if (!isMissingFileError(error)) throw error;
    }
}

function isMissingFileError(error: unknown): boolean {
    return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

function getErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}
