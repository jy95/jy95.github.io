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

type ItemResult = {
    item: CoverSearchItem;
    status: 'existing' | 'saved' | 'not-found' | 'failed';
    error?: string;
};

export async function syncCoversBySearch(items: CoverSearchItem[], outputRoot: string): Promise<void> {
    const results: ItemResult[] = [];

    try {
        for (const item of items) {
            results.push(await processItem(item, outputRoot));
        }
    } finally {
        await closeBrowser();
    }

    const count = (status: ItemResult['status']) =>
        results.filter(result => result.status === status).length;
    const failures = results.filter(result => result.status === 'failed');

    console.log([
        `Cover search completed: ${results.length} items`,
        `Saved: ${count('saved')}`,
        `Already present: ${count('existing')}`,
        `Not found: ${count('not-found')}`,
        `Failed: ${failures.length}`,
        ...failures.map(({ item, error }) => `- [${item.id}] ${item.label}: ${error}`),
    ].join('\n'));
}

async function processItem(item: CoverSearchItem, outputRoot: string): Promise<ItemResult> {
    const itemDir = path.join(outputRoot, String(item.id));

    if (await hasCover(itemDir)) {
        return { item, status: 'existing' };
    }

    try {
        const [imageUrl] = await imageSearch(item.searchQuery, {
            engines: SEARCH_ENGINES,
            n: RESULTS_PER_SEARCH,
        });

        if (!imageUrl) {
            await waitBeforeNextItem();
            return { item, status: 'not-found' };
        }

        await downloadAndConvertCover(imageUrl, itemDir);
        await waitBeforeNextItem();
        return { item, status: 'saved' };
    } catch (error: unknown) {
        await waitBeforeNextItem();
        return { item, status: 'failed', error: getErrorMessage(error) };
    }
}

async function hasCover(itemDir: string): Promise<boolean> {
    try {
        const files = await readdir(itemDir);
        return files.some(file => COVER_FILE_PATTERN.test(file));
    } catch {
        return false;
    }
}

async function waitBeforeNextItem(): Promise<void> {
    await sleep(randomDelay(MIN_DELAY_MS, MAX_DELAY_MS));
}

async function downloadAndConvertCover(url: string, targetDir: string): Promise<void> {
    const coverPath = path.join(targetDir, COVER_FILE_NAME);
    const temporaryPath = `${coverPath}.tmp`;

    try {
        await mkdir(targetDir, { recursive: true });

        const { buffer } = await downloadImageBuffer(url);
        await convertBufferToWebp(buffer, temporaryPath);
        await rename(temporaryPath, coverPath);
    } catch (error: unknown) {
        await removeTemporaryFile(temporaryPath);
        throw error;
    }
}

async function removeTemporaryFile(filePath: string): Promise<void> {
    try {
        await unlink(filePath);
    } catch {
        // The temporary file may not exist.
    }
}

function getErrorMessage(error: unknown): string {
    if (typeof error === 'object' && error !== null && 'message' in error) {
        return String(error.message);
    }

    return String(error);
}
