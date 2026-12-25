import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CardGame } from "@/domain/games";

const mocks = vi.hoisted(() => ({
    loadTierListCardGames: vi.fn(), loadSeriesGameLinks: vi.fn(),
    writeJsonFile: vi.fn(), getRelatedGames: vi.fn(),
}));
vi.mock("./common/games-tier-list-extractor", () => ({ loadTierListCardGames: mocks.loadTierListCardGames }));
vi.mock("./common/runExtractor", () => ({ writeJsonFile: mocks.writeJsonFile }));
vi.mock("./series", () => ({ loadSeriesGameLinks: mocks.loadSeriesGameLinks }));
vi.mock("@/domain/discovery/relatedGames", async (importOriginal) => {
    const actual = await importOriginal<typeof import("@/domain/discovery/relatedGames")>();
    return { ...actual, getRelatedGames: mocks.getRelatedGames };
});
import { extractAndSaveRelatedGames } from "./related-games";

const card = (id: string, title: string): CardGame => ({
    id, title, genres: [1], platform: 1, duration: "01:00:00",
    imagePath: `/covers/${id}/cover.webp`, url: `https://www.youtube.com/watch?v=${id}`, url_type: "VIDEO",
} as CardGame);

describe("extractAndSaveRelatedGames", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.loadTierListCardGames
            .mockReturnValueOnce([{ databaseId: 1, game: card("target", "Target"), category: "tier_not_evaluated" }])
            .mockReturnValueOnce([{ databaseId: 2, game: card("candidate", "Candidate"), category: "tier_good" }]);
        mocks.loadSeriesGameLinks.mockReturnValue([{ game: 1, series: 7, order: 2 }, { game: 2, series: 7, order: 1 }]);
        mocks.getRelatedGames.mockReturnValue([{ game: card("candidate", "Candidate"), score: 123 }]);
    });

    it("writes a compact array to the target game's file", async () => {
        await extractAndSaveRelatedGames({} as never, "/tmp/related-games");
        expect(mocks.getRelatedGames).toHaveBeenCalledWith(
            expect.objectContaining({ id: "target" }),
            { candidates: [expect.objectContaining({ id: "candidate" })], bigramsById: expect.any(Map) },
            { seriesMap: { target: { id: "7", order: 2 }, candidate: { id: "7", order: 1 } }, tierMap: { candidate: "tier_good" }, limit: 12 },
        );
        expect(mocks.writeJsonFile).toHaveBeenCalledWith("/tmp/related-games/target.json", [{
            id: "candidate", title: "Candidate", imagePath: "/covers/candidate/cover.webp",
            url: "https://www.youtube.com/watch?v=candidate", url_type: "VIDEO",
        }]);
    });
});
