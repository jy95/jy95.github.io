import { afterEach, describe, expect, expectTypeOf, it, vi } from "vitest";
import type { CardGame } from "@/domain/games";
import type { BacklogEntry, GameDetailsResource, GameDetailsResponse, PlanningEntry } from "@/domain/games/details";

vi.mock("@/app/api/games/games.json", () => ({ default: [
    { id: 10, title: "Published playlist", playlistId: "shared", platform: 1, genres: [2], coverFile: "custom.webp", duration: "01:00:00", developers: [{ id: 1, name: "Developer" }] },
    { id: 11, title: "Published video", videoId: "video-id", platform: 2, genres: [3] },
] }));
vi.mock("@/app/api/dlcs/dlcs.json", () => ({ default: [
    { id: "dlc-parent", game_title: "Batman Arkham City", dlcs: [
        { id: 203, title: "Harley Quinn's Revenge", videoId: "XGEgNG67oXA", duration: "01:12:35", platform: 1, releaseDate: "2012-05-29", developers: [{ id: 1, name: "Developer" }] },
        { id: 204, title: "Overlapping DLC", playlistId: "shared", platform: 1 },
    ] },
    { id: "second-parent", game_title: "Playlist game", dlcs: [
        { id: 205, title: "Playlist DLC", playlistId: "dlc-playlist", duration: "02:00:00", platform: 2, coverFile: "dlc.webp", publishers: [{ id: 2, name: "Publisher" }] },
        { id: 206, title: "DLC before planning", videoId: "207", platform: 3 },
        { id: 208, title: "DLC before backlog", videoId: "209", platform: 4 },
    ] },
] }));
vi.mock("@/app/api/planning/planning.json", () => ({ default: [
    { title: "Overlapping planning", playlistId: "shared", platform: 1 },
    { title: "Recorded planning", videoId: "42", platform: 2, endAt: "2020-01-01", coverFile: "planned.webp" },
    { title: "Pending planning", playlistId: "pending", platform: 3, availableAt: "2099-01-01" },
    { title: "Planning behind DLC", videoId: "207", platform: 3 },
] }));
vi.mock("@/app/api/backlog/backlog.json", () => ({ default: [
    { id: 42, title: "Overlapping backlog" },
    { id: 101, title: "Backlog game", notes: "Keep notes", hltb_main: "10:00:00", platform: 4 },
    { id: 207, title: "Backlog behind DLC and planning" },
    { id: 209, title: "Backlog behind DLC" },
] }));

import { resolveGameDetailsFor } from "@/lib/gameDetails";
import * as gamesData from "@/lib/gamesData";
import { GET as getGames } from "@/app/api/games/route";
import { GET as getDlcGroup } from "@/app/api/dlcs/[id]/route";
import { GET as getPlanning } from "@/app/api/planning/route";
import { GET as getBacklog } from "@/app/api/backlog/route";

afterEach(() => vi.restoreAllMocks());

async function details(resource: GameDetailsResource, id: string): Promise<GameDetailsResponse> {
    const result = await resolveGameDetailsFor(resource, id);
    expect(result).toBeDefined();
    return result!;
}

describe("resource-scoped game detail resolution", () => {
    it("preserves the published playlist transformation and catalogue fields", async () => {
        const result = await details("games", "shared");
        expect(result).toMatchObject({
            source: "published",
            game: {
                id: "shared", title: "Published playlist", url_type: "PLAYLIST",
                url: "https://www.youtube.com/playlist?list=shared",
                imagePath: "/covers/shared/custom.webp", duration: "01:00:00",
                developers: [{ id: 1, name: "Developer" }],
            },
        });
        const catalogue = await (await getGames(new Request("http://localhost/api/games"))).json();
        expect(result.game).toEqual(catalogue.items[0]);
    });

    it("preserves video identity and default cover paths rather than raw numeric IDs", async () => {
        const result = await details("games", "video-id");
        expect(result).toMatchObject({
            source: "published",
            game: {
                id: "video-id", url_type: "VIDEO",
                url: "https://www.youtube.com/watch?v=video-id",
                imagePath: "/covers/video-id/cover.webp",
            },
        });
        expect(await resolveGameDetailsFor("games", "11")).toBeUndefined();
    });

    it("uses the same transformation for an individual video DLC and its parent-DLC group", async () => {
        const result = await details("dlcs", "XGEgNG67oXA");
        expect(result).toMatchObject({
            source: "published", category: "dlcs",
            game: {
                id: "XGEgNG67oXA", title: "Harley Quinn's Revenge",
                videoId: "XGEgNG67oXA", url_type: "VIDEO",
                url: "https://www.youtube.com/watch?v=XGEgNG67oXA",
                imagePath: "/covers/XGEgNG67oXA/cover.webp",
                duration: "01:12:35", platform: 1, releaseDate: "2012-05-29",
                developers: [{ id: 1, name: "Developer" }],
            },
        });
        const group = await getDlcGroup(new Request("http://localhost/api/dlcs"), { params: Promise.resolve({ id: "dlc-parent" }) });
        expect(result.game).toEqual((await group.json()).items[0]);
    });

    it("preserves playlist DLC identity and custom cover fields", async () => {
        const result = await details("dlcs", "dlc-playlist");
        expect(result).toMatchObject({
            source: "published", category: "dlcs",
            game: {
                id: "dlc-playlist", title: "Playlist DLC", playlistId: "dlc-playlist",
                url_type: "PLAYLIST", url: "https://www.youtube.com/playlist?list=dlc-playlist",
                imagePath: "/covers/dlc-playlist/dlc.webp", coverFile: "dlc.webp",
                duration: "02:00:00", platform: 2, publishers: [{ id: 2, name: "Publisher" }],
            },
        });
        const group = await getDlcGroup(new Request("http://localhost/api/dlcs"), { params: Promise.resolve({ id: "second-parent" }) });
        expect(result.game).toEqual((await group.json()).items[0]);
    });

    it("preserves recorded planning status and canonical cover paths", async () => {
        const result = await details("planning", "42");
        expect(result).toMatchObject({
            source: "planning",
            game: { id: "42", title: "Recorded planning", status: "RECORDED", imagePath: "/covers/42/planned.webp" },
        });
        const planning = await getPlanning();
        expect(result.game).toEqual((await planning.json())[1]);
    });

    it("preserves pending planning status and availability", async () => {
        expect(await details("planning", "pending")).toMatchObject({
            source: "planning",
            game: { id: "pending", status: "PENDING", availableAt: "2099-01-01", imagePath: "/covers/pending/cover.webp" },
        });
    });

    it("uses the stored backlog ID rather than its array index and preserves backlog fields", async () => {
        const result = await details("backlog", "101");
        expect(result).toEqual({
            source: "backlog",
            game: { id: "101", title: "Backlog game", notes: "Keep notes", hltb_main: "10:00:00", platform: 4, imagePath: "/backlogcovers/101/cover.webp" },
        });
        const backlog = await getBacklog();
        expect(result.game).toEqual((await backlog.json())[1]);
        expect(await resolveGameDetailsFor("backlog", "1")).toBeUndefined();
    });

    it("resolves identical published, DLC, planning and backlog IDs only within the requested resource", async () => {
        expect(await details("games", "shared")).toMatchObject({ source: "published", game: { title: "Published playlist" } });
        expect(await details("dlcs", "shared")).toMatchObject({ source: "published", category: "dlcs", game: { title: "Overlapping DLC" } });
        expect(await details("planning", "shared")).toMatchObject({ source: "planning", game: { title: "Overlapping planning" } });
        expect(await details("backlog", "42")).toMatchObject({ source: "backlog", game: { title: "Overlapping backlog" } });
    });

    it.each([
        { id: "207", dlc: "DLC before planning", planning: "Planning behind DLC", backlog: "Backlog behind DLC and planning" },
        { id: "209", dlc: "DLC before backlog", planning: undefined, backlog: "Backlog behind DLC" },
    ])("keeps overlapping ID $id distinct across DLC, planning and backlog", async ({ id, dlc, planning, backlog }) => {
        expect(await resolveGameDetailsFor("dlcs", id)).toMatchObject({ category: "dlcs", game: { title: dlc } });
        if (planning) expect(await resolveGameDetailsFor("planning", id)).toMatchObject({ source: "planning", game: { title: planning } });
        expect(await resolveGameDetailsFor("backlog", id)).toMatchObject({ source: "backlog", game: { title: backlog } });
    });

    const resources = [
        ["games", "loadPublishedGames"],
        ["dlcs", "loadDlcGroups"],
        ["planning", "loadPlanningGames"],
        ["backlog", "loadBacklogGames"],
    ] as const;

    const loaders = {
        games: "loadPublishedGames",
        dlcs: "loadDlcGroups",
        planning: "loadPlanningGames",
        backlog: "loadBacklogGames",
    } as const;

    it.each(resources)("returns undefined for an unmatched %s ID without loading other resources", async resource => {
        const spies = {
            games: vi.spyOn(gamesData, "loadPublishedGames"),
            dlcs: vi.spyOn(gamesData, "loadDlcGroups"),
            planning: vi.spyOn(gamesData, "loadPlanningGames"),
            backlog: vi.spyOn(gamesData, "loadBacklogGames"),
        };
        expect(await resolveGameDetailsFor(resource, "unknown")).toBeUndefined();
        expect(spies[resource]).toHaveBeenCalledOnce();
        for (const [otherResource, loader] of Object.entries(spies)) {
            if (otherResource !== resource) expect(loader).not.toHaveBeenCalled();
        }
    });

    it.each(resources)("propagates %s loader failures", async (resource, loaderName) => {
        vi.spyOn(gamesData, loaders[resource]).mockRejectedValueOnce(new Error("Data unavailable"));
        await expect(resolveGameDetailsFor(resource, "unknown")).rejects.toThrow("Data unavailable");
    });

    it("keeps each response discriminator associated with its domain type", () => {
        expectTypeOf<Extract<GameDetailsResponse, { source: "published" }>["game"]>().toEqualTypeOf<CardGame>();
        expectTypeOf<Extract<GameDetailsResponse, { source: "planning" }>["game"]>().toEqualTypeOf<PlanningEntry>();
        expectTypeOf<Extract<GameDetailsResponse, { source: "backlog" }>["game"]>().toEqualTypeOf<BacklogEntry>();
    });
});
