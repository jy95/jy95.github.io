import { mkdir, readdir, rename, unlink } from 'node:fs/promises';
import path from 'node:path';
import { imageSearch, closeBrowser } from 'imgsearch-api';
import { sleep, randomDelay } from './delay';
import { downloadImageBuffer } from './imageDownload';
import { convertBufferToWebp } from './imageConvert';

const COVER_FILE_NAME = 'cover.webp';
const COVER_FILE_PATTERN = /^cover\.(?:webp|png|jpe?g|gif|avif|bmp|svg)$/i;
const SEARCH_ENGINES: ('bing' | 'ddg')[] = ['bing', 'ddg'];
const RESULTS_PER_SEARCH = 5;
const MIN_DELAY_MS = 1000;
const MAX_DELAY_MS = 2000;

export interface CoverSearchItem {
    id: string | number;
    label: string;
    searchQuery: string;
}

type ItemStatus = 'saved' | 'existing' | 'not-found';
type ItemCounts = Record<ItemStatus, number>;

export async function syncCoversBySearch(items: CoverSearchItem[], outputRoot: string): Promise<void> {
    const counts: ItemCounts = { saved: 0, existing: 0, 'not-found': 0 };
    const failures: string[] = [];

    try {
        for (const item of items) {
            await recordItemResult(item, outputRoot, counts, failures);
        }
    } finally {
        await closeBrowserAndLogSummary(() => {
            logSummary(items.length, counts, failures);
        });
    }
}

async function recordItemResult(
    item: CoverSearchItem,
    outputRoot: string,
    counts: ItemCounts,
    failures: string[],
): Promise<void> {
    try {
        const status = await processItem(item, outputRoot);
        incrementCount(counts, status);
    } catch (error: unknown) {
        failures.push(`- [${item.id}] ${item.label}: ${getErrorMessage(error)}`);
    }
}

function incrementCount(counts: ItemCounts, status: ItemStatus): void {
    switch (status) {
        case 'saved':
            counts.saved++;
            break;
        case 'existing':
            counts.existing++;
            break;
        case 'not-found':
            counts['not-found']++;
            break;
    }
}

async function closeBrowserAndLogSummary(logSummary: () => void): Promise<void> {
    try {
        await closeBrowser();
    } finally {
        logSummary();
    }
}

function logSummary(
    total: number,
    counts: ItemCounts,
    failures: string[],
): void {
    console.log([
        `Cover search completed: ${total} items`,
        `Saved: ${counts.saved}`,
        `Already present: ${counts.existing}`,
        `Not found: ${counts['not-found']}`,
        `Failed: ${failures.length}`,
        ...failures,
    ].join('\n'));
}

async function processItem(item: CoverSearchItem, outputRoot: string): Promise<ItemStatus> {
    const itemDir = path.join(outputRoot, String(item.id));
    await mkdir(itemDir, { recursive: true });

    if (await hasCover(itemDir)) {
        return 'existing';
    }

    return searchAndSaveCover(item, itemDir);
}

async function searchAndSaveCover(item: CoverSearchItem, itemDir: string): Promise<ItemStatus> {
    try {
        const [imageUrl] = await imageSearch(item.searchQuery, {
            engines: SEARCH_ENGINES,
            n: RESULTS_PER_SEARCH,
        });

        if (!imageUrl) {
            return 'not-found';
        }

        await downloadAndConvertCover(imageUrl, itemDir);
        return 'saved';
    } finally {
        await sleep(randomDelay(MIN_DELAY_MS, MAX_DELAY_MS));
    }
}

function hasCover(itemDir: string): Promise<boolean> {
    return readdir(itemDir).then(files => files.some(file => COVER_FILE_PATTERN.test(file)));
}

async function downloadAndConvertCover(url: string, targetDir: string): Promise<void> {
    const coverPath = path.join(targetDir, COVER_FILE_NAME);
    const temporaryPath = `${coverPath}.tmp`;

    try {
        const { buffer } = await downloadImageBuffer(url);
        await convertBufferToWebp(buffer, temporaryPath);
        await rename(temporaryPath, coverPath);
    } catch (error: unknown) {
        await removeTemporaryFile(temporaryPath);
        throw error;
    }
}

function removeTemporaryFile(filePath: string): Promise<void> {
    return unlink(filePath).catch(() => undefined);
}

function getErrorMessage(error: unknown): string {
    return String((error as Error)?.message ?? error);
}
