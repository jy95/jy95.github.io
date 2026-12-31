import { mkdir, readdir, rename, unlink } from 'node:fs/promises';
import path from 'node:path';
import { imageSearch, closeBrowser } from 'imgsearch-api';
import { sleep, randomDelay } from './delay';
import { downloadImageBuffer } from './imageDownload';
import { convertBufferToWebp } from './imageConvert';

const COVER_FILE_NAME = 'cover.webp';
const COVER_FILE_PATTERN = /^cover\.(?:webp|png|jpe?g|gif|avif|bmp|svg)$/i;

export interface CoverSearchItem {
    id: string | number;
    label: string;
    searchQuery: string;
}

export interface CoverSearchOptions {
    outputRoot: string;
    delayRangeMs?: [number, number];
    searchEngines?: ('bing' | 'ddg' | 'yandex' | 'google')[];
    resultsPerSearch?: number;
}

type ResolvedCoverSearchOptions = Required<CoverSearchOptions>;

export async function syncCoversBySearch(items: CoverSearchItem[], options: CoverSearchOptions): Promise<void> {
    const settings: ResolvedCoverSearchOptions = {
        outputRoot: options.outputRoot,
        delayRangeMs: options.delayRangeMs ?? [1000, 2000],
        searchEngines: options.searchEngines ?? ['bing', 'ddg'],
        resultsPerSearch: options.resultsPerSearch ?? 5,
    };

    console.log(`🚀 Starting cover fetch for ${items.length} items...`);

    try {
        for (const item of items) {
            await processItem(item, settings);
        }
    } finally {
        await closeBrowser();
    }

    console.log('\n✨ Done!');
}

async function processItem(item: CoverSearchItem, options: ResolvedCoverSearchOptions): Promise<void> {
    const itemDir = path.join(options.outputRoot, String(item.id));

    if (await hasCover(itemDir)) {
        console.log(`⏩ [${item.id}] ${item.label} (Already exists)`);
        return;
    }

    const imageUrl = await searchImage(item, options);

    if (imageUrl) {
        console.log(`    🔗 Image found: ${imageUrl}`);

        const savedFileName = await downloadAndConvertCover(imageUrl, itemDir);

        if (savedFileName) {
            console.log(`    ✅ Saved: ${item.id}/${savedFileName}`);
        }
    }

    await waitBeforeNextItem(options.delayRangeMs);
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

async function searchImage(
    item: CoverSearchItem,
    options: ResolvedCoverSearchOptions
): Promise<string | null> {
    console.log(`🔍 Searching: "${item.searchQuery}"`);

    try {
        const results = await imageSearch(item.searchQuery, {
            engines: options.searchEngines,
            n: options.resultsPerSearch,
        });
        const imageUrl = results[0] ?? null;

        if (!imageUrl) {
            console.log(`    ⚠️ No image found for: ${item.label} (${item.id})`);
        }

        return imageUrl;
    } catch (error: unknown) {
        console.error(`    ❌ Search error: ${getErrorMessage(error)}`);
        return null;
    }
}

async function waitBeforeNextItem([minimum, maximum]: [number, number]): Promise<void> {
    const delay = randomDelay(minimum, maximum);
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
    return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

function getErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}
