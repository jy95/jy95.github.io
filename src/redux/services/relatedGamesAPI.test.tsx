import { describe, it, expect, beforeEach, vi } from "vitest";
import { configureStore } from "@reduxjs/toolkit";
import { stubRtkFetch, calledUrl } from "@/test/mocks/rtkFetch";

const fetchMock = stubRtkFetch();
vi.stubGlobal("fetch", fetchMock);
const { relatedGamesAPI } = await import("./relatedGamesAPI");

function makeStore() {
    return configureStore({
        reducer: { [relatedGamesAPI.reducerPath]: relatedGamesAPI.reducer },
        middleware: (getDefault) => getDefault().concat(relatedGamesAPI.middleware),
    });
}

function jsonResponse(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("relatedGamesAPI.getRelatedGames", () => {
    beforeEach(() => {
        fetchMock.mockReset();
        fetchMock.mockImplementation(async () => jsonResponse([]));
    });

    it("requests only the selected game's JSON file", async () => {
        await makeStore().dispatch(relatedGamesAPI.endpoints.getRelatedGames.initiate("game id"));
        expect(calledUrl(fetchMock).pathname).toBe("/related-games/game%20id.json");
    });

    it("treats a missing file as an empty recommendation list", async () => {
        fetchMock.mockImplementation(async () => jsonResponse({}, 404));
        const result = await makeStore().dispatch(relatedGamesAPI.endpoints.getRelatedGames.initiate("missing"));
        expect(result).toMatchObject({ data: [] });
    });
});
