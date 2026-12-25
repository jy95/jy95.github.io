import { describe, it, expect } from "vitest";
import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { useExtractorHarness } from "./common/extractorTestHarness";
import { hasRealDb } from "../tasks/testDbHelper";
import { extractAndSaveRelatedGames } from "./related-games";

describe.skipIf(!hasRealDb)("extractAndSaveRelatedGames", () => {
    const ctx = useExtractorHarness("extractAndSaveRelatedGames");
    async function readGenerated() {
        const files = await readdir(ctx.outPath);
        return Object.fromEntries(await Promise.all(files.map(async (file) => [
            decodeURIComponent(file.slice(0, -5)),
            JSON.parse(await readFile(resolve(ctx.outPath, file), "utf-8")),
        ])));
    }

    it("writes one JSON array per planning game id", async () => {
        await extractAndSaveRelatedGames(ctx.db, ctx.outPath);
        const written = await readGenerated();
        const planningIds = (ctx.db.prepare("SELECT COALESCE(g.videoId, g.playlistId) AS identifier FROM games_in_future g").all() as { identifier: string }[]).map(({ identifier }) => identifier);
        expect(Object.keys(written).sort()).toEqual(planningIds.sort());
        expect(Object.values(written).every(Array.isArray)).toBe(true);
    });

    it("limits recommendations to 12, excludes the target, and writes compact entries", async () => {
        await extractAndSaveRelatedGames(ctx.db, ctx.outPath);
        const written = await readGenerated();
        for (const [gameId, related] of Object.entries(written) as [string, { id: string }[]][]) {
            expect(related.length).toBeLessThanOrEqual(12);
            expect(related.some(({ id }) => id === gameId)).toBe(false);
            for (const entry of related) expect(Object.keys(entry).sort()).toEqual(["id", "imagePath", "title", "url", "url_type"]);
        }
    });

    it("produces identical results on repeated runs", async () => {
        await extractAndSaveRelatedGames(ctx.db, ctx.outPath);
        const first = await readGenerated();
        await extractAndSaveRelatedGames(ctx.db, ctx.outPath);
        expect(await readGenerated()).toEqual(first);
    });
});
