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

export async function syncCoversBySearch(items: CoverSearchItem[], outputRoot: string): Promise<void> {
    console.log(`🚀 Starting cover fetch for ${items.length} items...`);

    try {
        for (const item of items) {
            await processItem(item, outputRoot);
        }
    } finally {
        await closeBrowser();
    }

    console.log('\n✨ Done!');
}

async function processItem(item: CoverSearchItem, outputRoot: string): Promise<void> {
    const itemDir = path.join(outputRoot, String(item.id));

    if (await hasCover(itemDir)) {
        console.log(`⏩ [${item.id}] ${item.label} (Already exists)`);
        return;
    }

    const imageUrl = await searchImage(item);

    if (imageUrl) {
        console.log(`    🔗 Image found: ${imageUrl}`);

        const savedFileName = await downloadAndConvertCover(imageUrl, itemDir);

        if (savedFileName) {
            console.log(`    ✅ Saved: ${item.id}/${savedFileName}`);
        }
    }

    await waitBeforeNextItem();
}

async function hasCover(itemDir: string): Promise<boolean> {
    try {
        const files = await readdir(itemDir);
        return files.some((file) => COVER_FILE_PATTERN.test(file));
    } catch (error: unknown) {
        if (isMissingFileError(error)) return false;
        throw error;
    }
}

async function searchImage(item: CoverSearchItem): Promise<string | undefined> {
    console.log(`🔍 Searching: "${item.searchQuery}"`);

    try {
        const [imageUrl] = await imageSearch(item.searchQuery, {
            engines: SEARCH_ENGINES,
            n: RESULTS_PER_SEARCH,
        });

        if (!imageUrl) {
            console.log(`    ⚠️ No image found for: ${item.label} (${item.id})`);
        }

        return imageUrl;
    } catch (error: unknown) {
        console.error(`    ❌ Search error: ${getErrorMessage(error)}`);
        return undefined;
    }
}

async function waitBeforeNextItem(): Promise<void> {
    const delay = randomDelay(MIN_DELAY_MS, MAX_DELAY_MS);
    console.log(`    ⏳ Waiting ${delay} ms...`);
    await sleep(delay);
}

async function downloadAndConvertCover(url: string, targetDir: string): Promise<string | null> {
    const coverPath = path.join(targetDir, COVER_FILE_NAME);
    const temporaryPath = `${coverPath}.tmp`;

    try {
        await mkdir(targetDir, { recursive: true });

        const { buffer } = await downloadImageBuffer(url);
        await convertBufferToWebp(buffer, temporaryPath);
        await rename(temporaryPath, coverPath);

        return COVER_FILE_NAME;
    } catch (error: unknown) {
        await removeTemporaryFile(temporaryPath);
        console.error(`      ❌ Download error: ${getErrorMessage(error)}`);
        return null;
    }
}

async function removeTemporaryFile(filePath: string): Promise<void> {
    try {
        await unlink(filePath);
    } catch (error: unknown) {
        if (!isMissingFileError(error)) {
            console.error(`      ❌ Temporary file cleanup error: ${getErrorMessage(error)}`);
        }
    }
}

function isMissingFileError(error: unknown): boolean {
    return typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'ENOENT';
}

function getErrorMessage(error: unknown): string {
    if (
        typeof error === 'object' &&
        error !== null &&
        'message' in error
    ) {
        return String(error.message);
    }

    return String(error);
}
