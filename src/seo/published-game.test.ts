import { describe, expect, it, vi } from "vitest";

import type { CardGame } from "@/domain/games";

import { toJsonLd } from "./published-game";

vi.mock("@/lib/siteUrl", () => ({
    getSiteUrl: () => "https://example.com",
}));

function makeGame(overrides: Partial<CardGame> = {}): CardGame {
    return {
        id: "video-1",
        title: "Example game",
        imagePath: "/covers/video-1/cover.webp",
        url: "https://www.youtube.com/watch?v=video-1",
        url_type: "VIDEO",
        ...overrides,
    };
}

function expectPropertyAbsent(
    object: object | null | undefined,
    property: PropertyKey,
) {
    const value =
        object != null && Object.hasOwn(object, property)
            ? (object as Record<PropertyKey, unknown>)[property]
            : undefined;

    expect(value).toBeUndefined();
}

describe("toJsonLd", () => {
    describe("metadata mapping", () => {
        it("maps game metadata and company names", () => {
            const game = makeGame({
                platform: 1,
                genres: [1, 4],
                releaseDate: "2020-02-29",
                duration: "01:12:35",
                publishers: [
                    { id: 1, name: "Publisher One" },
                    { id: 2, name: "Publisher Two" },
                ],
                developers: [{ id: 3, name: "Developer" }],
            });

            expect(toJsonLd(game)).toMatchObject({
                "@context": "https://schema.org",
                "@type": "VideoGame",
                name: "Example game",
                thumbnailUrl: "https://example.com/covers/video-1/cover.webp",
                gamePlatform: "PC",
                genre: ["Action", "Board Games"],
                datePublished: "2020-02-29",
                publisher: [
                    { "@type": "Organization", name: "Publisher One" },
                    { "@type": "Organization", name: "Publisher Two" },
                ],
                author: [{ "@type": "Organization", name: "Developer" }],
                associatedMedia: {
                    "@type": "VideoObject",
                    url: "https://www.youtube.com/watch?v=video-1",
                    duration: "PT1H12M35S",
                },
            });
        });

        it("omits undefined optional metadata", () => {
            const result = toJsonLd(makeGame());

            expectPropertyAbsent(result, "gamePlatform");
            expectPropertyAbsent(result, "genre");
            expectPropertyAbsent(result, "publisher");
            expectPropertyAbsent(result, "author");
            expectPropertyAbsent(result, "datePublished");
            expectPropertyAbsent(result.associatedMedia, "duration");
            expectPropertyAbsent(result.associatedMedia, "uploadDate");
        });

        it.each([
            ["00:00:00", undefined],
            ["00:05:00", "PT5M"],
            ["00:00:01", "PT1S"],
            ["120:00:00", "PT120H"],
        ])("maps duration %s to %s", (duration, expected) => {
            const media = toJsonLd(makeGame({ duration })).associatedMedia;

            if (expected === undefined) {
                expectPropertyAbsent(media, "duration");
            } else {
                expect(media).toHaveProperty("duration", expected);
            }
        });
    });

    describe("regression", () => {
        it("omits an invalid walkthrough duration", () => {
            const result = toJsonLd(makeGame({ duration: "not-a-duration" }));

            expectPropertyAbsent(result.associatedMedia, "duration");
        });

        it("does not modify the input game", () => {
            const game = makeGame({
                genres: [1, 4],
                publishers: [{ id: 1, name: "Publisher" }],
            });
            const original = structuredClone(game);

            toJsonLd(game);

            expect(game).toEqual(original);
        });
    });
});