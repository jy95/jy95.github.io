import { beforeEach, describe, expect, it, vi } from "vitest";

const resolveGameDetailsFor = vi.hoisted(() => vi.fn());
vi.mock("@/lib/gameDetails", () => ({ resolveGameDetailsFor }));

import { GET as getGame } from "@/app/api/games/detail/[id]/route";
import { GET as getDlc } from "@/app/api/dlcs/items/[id]/route";
import { GET as getPlanning } from "@/app/api/planning/[id]/route";
import { GET as getBacklog } from "@/app/api/backlog/[id]/route";

const endpoints = [
    ["games", getGame],
    ["dlcs", getDlc],
    ["planning", getPlanning],
    ["backlog", getBacklog],
] as const;

describe("resource-specific game detail API routes", () => {
    beforeEach(() => {
        resolveGameDetailsFor.mockReset();
    });

    it.each(endpoints)("loads only the %s resource", async (resource, get) => {
        const details = { source: "published", game: { id: "shared", title: "Game" } };
        resolveGameDetailsFor.mockResolvedValue(details);

        const response = await get(new Request("http://localhost"), { params: Promise.resolve({ id: "shared" }) });

        expect(resolveGameDetailsFor).toHaveBeenCalledWith(resource, "shared");
        expect(response.status).toBe(200);
        expect(response.headers.get("Cache-Control")).toBe("public, max-age=86400, must-revalidate");
        expect(await response.json()).toEqual(details);
    });

    it.each(endpoints)("returns 404 for a missing %s resource", async (_resource, get) => {
        resolveGameDetailsFor.mockResolvedValue(undefined);
        const response = await get(new Request("http://localhost"), { params: Promise.resolve({ id: "missing" }) });
        expect(response.status).toBe(404);
        expect(await response.json()).toEqual({ error: "Game not found" });
    });
});
