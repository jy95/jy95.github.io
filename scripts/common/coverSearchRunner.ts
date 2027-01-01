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

type CoverSearchStatus = 'saved' | 'existing' | 'notFound';

export async function syncCoversBySearch(items: CoverSearchItem[], outputRoot: string): Promise<void> {
    const counts = { saved: 0, existing: 0, notFound: 0 };
    const failures: string[] = [];

    try {
        for (const item of items) {
            try {
                const status = await processCoverItem(item, outputRoot);
                const incrementCount = new Map<CoverSearchStatus, () => void>([
                    ['saved', () => counts.saved++],
                    ['existing', () => counts.existing++],
                    ['notFound', () => counts.notFound++],
                ]);

                incrementCount.get(status)?.();
            } catch (error: unknown) {
                failures.push(`- [${item.id}] ${item.label}: ${String((error as Error)?.message ?? error)}`);
            }
        }
    } finally {
        await closeBrowser().finally(() => {
            console.log([
                `Cover search completed: ${items.length} items`,
                `Saved: ${counts.saved}`,
                `Already present: ${counts.existing}`,
                `Not found: ${counts.notFound}`,
                `Failed: ${failures.length}`,
                ...failures,
            ].join('\n'));
        });
    }
}

async function processCoverItem(item: CoverSearchItem, outputRoot: string): Promise<CoverSearchStatus> {
    const itemDir = path.join(outputRoot, String(item.id));
    await mkdir(itemDir, { recursive: true });

    if ((await readdir(itemDir)).some(file => COVER_FILE_PATTERN.test(file))) {
        return 'existing';
    }

    try {
        const [imageUrl] = await imageSearch(item.searchQuery, {
            engines: SEARCH_ENGINES,
            n: RESULTS_PER_SEARCH,
        });

        if (!imageUrl) {
            return 'notFound';
        }

        await downloadAndConvertCover(imageUrl, itemDir);
        return 'saved';
    } finally {
        await sleep(randomDelay(MIN_DELAY_MS, MAX_DELAY_MS));
    }
}

async function downloadAndConvertCover(url: string, targetDir: string): Promise<void> {
    const coverPath = path.join(targetDir, COVER_FILE_NAME);
    const temporaryPath = `${coverPath}.tmp`;

    try {
        const { buffer } = await downloadImageBuffer(url);
        await convertBufferToWebp(buffer, temporaryPath);
        await rename(temporaryPath, coverPath);
    } catch (error: unknown) {
        await unlink(temporaryPath).catch(() => undefined);
        throw error;
    }
}
