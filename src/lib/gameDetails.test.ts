import { beforeEach, describe, expect, it, vi } from "vitest";

const data = vi.hoisted(() => ({
    loadPublishedGames: vi.fn(),
    loadDlcGroups: vi.fn(),
    loadPlanningGames: vi.fn(),
    loadBacklogGames: vi.fn(),
    toPublishedGame: vi.fn((game: unknown) => game),
    toPlanningEntry: vi.fn((game: unknown) => game),
    toBacklogEntry: vi.fn((game: unknown) => game),
}));

vi.mock("@/domain/games", () => ({
    extractGameCardProps: (game: { id?: string | number; playlistId?: string; videoId?: string }) => ({
        id: String(game.playlistId ?? game.videoId ?? game.id),
    }),
}));

vi.mock("@/lib/gamesData", () => data);

import { resolveGameDetailsFor } from "./gameDetails";

const published = { playlistId: "shared", title: "Published game" };
const dlc = { playlistId: "shared", title: "Individual DLC" };
const planning = { videoId: "shared", title: "Planned game" };
const backlog = { id: 42, title: "Backlog game" };

const resources = [
    ["games", "shared", { source: "published", game: published }],
    ["dlcs", "shared", { source: "published", category: "dlcs", game: dlc }],
    ["planning", "shared", { source: "planning", game: planning }],
    ["backlog", "42", { source: "backlog", game: backlog }],
] as const;

const resourceLoaders = {
    games: data.loadPublishedGames,
    dlcs: data.loadDlcGroups,
    planning: data.loadPlanningGames,
    backlog: data.loadBacklogGames,
};

describe("resolveGameDetailsFor", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        data.loadPublishedGames.mockResolvedValue([published]);
        data.loadDlcGroups.mockResolvedValue([{ id: "parent", dlcs: [dlc] }]);
        data.loadPlanningGames.mockResolvedValue([planning]);
        data.loadBacklogGames.mockResolvedValue([backlog]);
    });

    it.each(resources)("resolves the shared ID only inside the %s resource", async (resource, id, expected) => {
        expect(await resolveGameDetailsFor(resource, id)).toMatchObject(expected);
        expect(resourceLoaders[resource]).toHaveBeenCalledOnce();
        for (const [otherResource, loader] of Object.entries(resourceLoaders)) {
            if (otherResource !== resource) expect(loader).not.toHaveBeenCalled();
        }
    });

    it("does not fall back to another category when the requested resource has no match", async () => {
        data.loadPublishedGames.mockResolvedValue([]);
        expect(await resolveGameDetailsFor("games", "shared")).toBeUndefined();
        expect(data.loadPublishedGames).toHaveBeenCalledOnce();
        expect(data.loadDlcGroups).not.toHaveBeenCalled();
        expect(data.loadPlanningGames).not.toHaveBeenCalled();
        expect(data.loadBacklogGames).not.toHaveBeenCalled();
    });

    it("keeps a planning video ID separate from the same numeric backlog ID", async () => {
        data.loadPlanningGames.mockResolvedValue([{ videoId: "42", title: "Recorded planning" }]);
        expect(await resolveGameDetailsFor("planning", "42")).toMatchObject({
            source: "planning",
            game: { title: "Recorded planning" },
        });
        expect(await resolveGameDetailsFor("backlog", "42")).toMatchObject({
            source: "backlog",
            game: { title: "Backlog game" },
        });
    });

    it.each(["games", "dlcs", "planning", "backlog"] as const)("propagates %s loader failures", async resource => {
        resourceLoaders[resource].mockRejectedValue(new Error("source unavailable"));
        await expect(resolveGameDetailsFor(resource, "shared")).rejects.toThrow("source unavailable");
    });
});
