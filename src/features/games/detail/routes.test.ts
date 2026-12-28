import { describe, expect, it } from "vitest";

import { gameDetailHref, gameDetailPath, isGameDetailPathname } from "./routes";
import type { SelectionCategory } from "@/domain/selection/types";

describe("game detail routes", () => {
    it.each([
        ["games", "/games/a%2Fb"],
        ["dlcs", "/dlcs/a%2Fb"],
        ["planning", "/planning/a%2Fb"],
        ["backlog", "/backlog/a%2Fb"],
    ] as const)("builds the %s URL with the ID encoded as one segment", (resource, expected) => {
        expect(gameDetailPath(resource, "a/b")).toBe(expected);
    });

    it.each([
        ["games", "/games/[id]"],
        ["dlcs", "/dlcs/[id]"],
        ["planning", "/planning/[id]"],
        ["backlog", "/backlog/[id]"],
    ] as const)("builds a typed %s navigation target", (category, pathname) => {
        expect(gameDetailHref(category, "a/b")).toEqual({ pathname, params: { id: "a/b" } });
    });

    it.each([
        "/games/123", "/dlcs/abc", "/planning/123", "/backlog/123",
        "/fr/games/123", "/en/dlcs/abc", "/fr/planning/123/", "/en/backlog/123/",
    ])("recognizes resource detail path %s", pathname => {
        expect(isGameDetailPathname(pathname)).toBe(true);
    });

    it.each([
        "/", "/games", "/series", "/dlcs", "/games/random",
        "/series/123", "/games/123/dlcs", "/games/123/dlcs/extra",
        "/games/series/123", "/games/dlcs/123", "/games/dlcs/item/123",
        "/games/detail/123", "/planning", "/backlog",
        "/games/123/nested", "/en/series", "/fr/video/123",
    ])("does not mistake a catalogue or legacy path for a detail page: %s", pathname => {
        expect(isGameDetailPathname(pathname)).toBe(false);
    });
});


it("does not resolve prototype properties as game-detail categories", () => {
    const untrustedCategory = "__proto__" as SelectionCategory;

    expect(() => gameDetailPath(untrustedCategory, "game-id")).toThrow();
    expect(() => gameDetailHref(untrustedCategory, "game-id")).toThrow();
});
