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

export async function syncCoversBySearch(items: CoverSearchItem[], outputRoot: string): Promise<void> {
    const counts = { saved: 0, existing: 0, 'not-found': 0 };
    const failures: string[] = [];
    const logSummary = () => {
        console.log([
            `Cover search completed: ${items.length} items`,
            `Saved: ${counts.saved}`,
            `Already present: ${counts.existing}`,
            `Not found: ${counts['not-found']}`,
            `Failed: ${failures.length}`,
            ...failures,
        ].join('\\n'));
    };

    try {
        for (const item of items) {
            try {
                counts[await processItem(item, outputRoot)]++;
            } catch (error: unknown) {
                failures.push(`- [${item.id}] ${item.label}: ${getErrorMessage(error)}`);
            }
        }
    } finally {
        try {
            await closeBrowser();
        } finally {
            logSummary();
        }
    }
}

async function processItem(item: CoverSearchItem, outputRoot: string): Promise<ItemStatus> {
    const itemDir = path.join(outputRoot, String(item.id));
    await mkdir(itemDir, { recursive: true });

    if (await hasCover(itemDir)) {
        return 'existing';
    }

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
        try {
            await unlink(temporaryPath);
        } catch {
            // The temporary file may not exist.
        }

        throw error;
    }
}

function getErrorMessage(error: unknown): string {
    if (typeof error === 'object' && error !== null && 'message' in error) {
        return String(error.message);
    }

    return String(error);
}
