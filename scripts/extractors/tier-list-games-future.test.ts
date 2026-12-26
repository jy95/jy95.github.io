import { describe, it, expect } from 'vitest';
import { readFile } from 'node:fs/promises';
import { useExtractorHarness } from '../extractors/common/extractorTestHarness';
import { loadTierListCardGames } from './common/games-tier-list-extractor';
import { hasRealDb } from '../tasks/testDbHelper';
import { extractAndSaveTierListGamesFuture } from './tier-list-games-future';

describe.skipIf(!hasRealDb)('extractAndSaveTierListGamesFuture', () => {
    const ctx = useExtractorHarness('extractAndSaveTierListGamesFuture');

    it('the total number of games across all categories equals games_in_future', async () => {
        const expectedCount = ctx.db
            .prepare('SELECT COUNT(*) AS n FROM games_in_future')
            .get() as { n: number };

        await extractAndSaveTierListGamesFuture(ctx.db, ctx.outPath);
        const written = JSON.parse(await readFile(ctx.outPath, 'utf-8')) as Record<string, unknown[]>;
        const total = Object.values(written).reduce((sum, list) => sum + list.length, 0);

        expect(total).toBe(expectedCount.n);
    });

    it('includes only categories that contain games', async () => {
        const expectedSlugs = [
            ...new Set(loadTierListCardGames(ctx.db, 'games_in_future').map(({ category }) => category)),
        ].sort();

        await extractAndSaveTierListGamesFuture(ctx.db, ctx.outPath);
        const written = JSON.parse(await readFile(ctx.outPath, 'utf-8')) as Record<string, unknown[]>;

        expect(Object.keys(written).sort()).toEqual(expectedSlugs);
        expect(Object.values(written).every((games) => games.length > 0)).toBe(true);
    });
});
