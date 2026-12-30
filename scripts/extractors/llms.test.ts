import {mkdir, mkdtemp, readFile, rm, writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join, resolve} from "node:path";
import {afterEach, describe, expect, it, vi} from "vitest";

vi.mock("next-intl/navigation", () => import("../../src/test/mocks/nextIntlNavigation"));

import {buildLlmContext, buildLlmFullContext, extractAndSaveLlmContext, type LlmContextData, type LlmContextSourcePaths} from "./llms";

const temporaryDirectories: string[] = [];
const publicPaths = [
    "/", "/games", "/selection", "/series", "/dlcs", "/games/random",
    "/games/:id", "/games/:id/dlcs", "/dlcs/:id", "/companies", "/backlog/:id",
    "/planning", "/planning/:id", "/backlog", "/tests", "/stats", "/links",
    "/tier", "/tier/games", "/tier/backlog", "/tier/tests", "/playlist/:id",
    "/video/:id", "/companies/:id", "/series/:id",
];

const data = (): LlmContextData => ({
    games: [
        {title: "Zulu", videoId: "video-z", platform: 1},
        {title: "Alpha", playlistId: "playlist-a", platform: 1},
        {title: "Duplicate", videoId: "duplicate-video", platform: 2},
        {title: "Duplicate", playlistId: "duplicate-playlist", platform: 1},
        ...Array.from({length: 10}, (_, index) => ({title: `Game ${index}`, playlistId: `playlist-${index}`, platform: 1})),
    ],
    dlcs: [{
        id: "group-1",
        game_title: "Example game",
        dlcs: [
            {title: "Zeta DLC", videoId: "dlc-video-z", platform: 1},
            {title: "Alpha DLC", playlistId: "dlc-playlist-a", platform: 1},
            {title: "Duplicate DLC", videoId: "dlc-duplicate-video", platform: 2},
            {title: "Duplicate DLC", playlistId: "dlc-duplicate-playlist", platform: 1},
        ],
    }],
    platforms: [{id: 1, name: "PC"}, {id: 2, name: "PSP"}],
    stats: {general: {
        games: {total: 19, total_available: 14},
        duration: {
            total: {hours: 120, minutes: 30, seconds: 10},
            total_available: {hours: 100, minutes: 20, seconds: 5},
        },
    }},
    backlog: [{}, {}, {}],
    planning: [{}, {}],
});

afterEach(async () => {
    await Promise.all(temporaryDirectories.splice(0).map((directory) =>
        rm(directory, {recursive: true, force: true}),
    ));
});

describe("LLM context extractor", () => {
    it("keeps the entry point small and delegates document rendering", async () => {
        const source = await readFile(resolve("scripts/extractors/llms.ts"), "utf-8");

        expect(source.split("\n").length).toBeLessThan(35);
        expect(source).toContain('import {buildLlmContext, buildLlmFullContext} from "./llms/document"');
        expect(source).toContain("buildLlmContext(data)");
    });

    it("documents every public page and orders the sections", () => {
        const output = buildLlmFullContext(data());

        for (const path of publicPaths) expect(output).toContain(`- ${path}:`);
        expect(output).not.toContain(": undefined");
        expect(output).toContain("/series/:id: View games associated with a specific series.");
        expect(output).toContain("/games/:id/dlcs: View downloadable-content walkthroughs associated with a specific parent game.");
        expect(output).not.toContain("/games/series");
        expect(output).not.toContain("/games/dlcs");
        expect(output).toContain("/games/:id: View details about a published game.");
        expect(output).toContain("/dlcs/:id: View details about an individual DLC walkthrough.");
        expect(output).toContain("/planning/:id: View details about a planned game.");
        expect(output).toContain("/backlog/:id: View details about a backlog candidate.");
        expect(output).not.toContain("/games/detail/:id");
        const headings = ["## Site pages", "## Feeds", "## Guidance for assistants", "## Current catalog", "## Published games", "## Published DLCs"];
        for (let index = 1; index < headings.length; index++) {
            expect(output.indexOf(headings[index - 1])).toBeLessThan(output.indexOf(headings[index]));
        }
    });

    it("lists the sitemap and feed endpoints", () => {
        const output = buildLlmFullContext(data());

        expect(output).toContain("- Sitemap: /sitemap.xml");
        expect(output).toContain("- JSON Feed: /feed.json");
        expect(output).toContain("- RSS Feed: /rss.xml");
    });

    it("uses general statistics and omits DLC, series, and test counts", () => {
        const output = buildLlmFullContext(data());

        expect(output).toContain("Published games: 14");
        expect(output).toContain("Available walkthrough duration: 100 hours 20 minutes 5 seconds");
        expect(output).toContain("Total catalog duration: 120 hours 30 minutes 10 seconds");
        expect(output).toContain("Backlog candidates: 3");
        expect(output).toContain("Planned items: 2");
        expect(output).not.toMatch(/Published DLCs:|Series:|Tests:/);
    });

    it("handles missing statistics safely", () => {
        const output = buildLlmContext({...data(), stats: {}});

        expect(output).toContain("Published games: 0");
        expect(output).toContain("Available walkthrough duration: 0 hours 0 minutes 0 seconds");
    });

    it("lists every game alphabetically with direct YouTube Markdown links", () => {
        const output = buildLlmFullContext(data());

        const alpha = "- [Alpha](https://www.youtube.com/playlist?list=playlist-a)";
        const zulu = "- [Zulu](https://www.youtube.com/watch?v=video-z)";
        expect(output).toContain(alpha);
        expect(output).toContain(zulu);
        expect(output.indexOf(alpha)).toBeLessThan(output.indexOf(zulu));
        expect(output).not.toMatch(/^- [^\n[]+ \(https:\/\/www\.youtube\.com\//m);
        for (let index = 0; index < 10; index++) {
            expect(output).toContain(`https://www.youtube.com/playlist?list=playlist-${index}`);
        }
        expect(output).not.toContain("playlistId");
        expect(output).not.toContain("videoId");
    });

    it("adds platform names only when duplicate titles need disambiguation", () => {
        const output = buildLlmFullContext(data());

        expect(output).toContain("- [Duplicate (PSP)](https://www.youtube.com/watch?v=duplicate-video)");
        expect(output).toContain("- [Duplicate (PC)](https://www.youtube.com/playlist?list=duplicate-playlist)");
        expect(output).toContain("- [Alpha](https://www.youtube.com/playlist?list=playlist-a)");
        expect(output).not.toContain("[Alpha (PC)]");
    });

    it("handles a missing platform mapping safely", () => {
        const sourceData = data();
        const games = sourceData.games.map((game) => game.title === "Duplicate" && game.platform === 2
            ? {...game, platform: 999}
            : game);

        expect(buildLlmFullContext({...sourceData, games})).toContain(
            "- [Duplicate](https://www.youtube.com/watch?v=duplicate-video)",
        );
    });

    it("reflects additions and removals in games data", () => {
        const sourceData = data();
        const changedGames = [
            ...sourceData.games.filter(({title}) => title !== "Alpha"),
            {title: "Beta", videoId: "video-b", platform: 1},
        ];
        const output = buildLlmFullContext({...sourceData, games: changedGames});

        expect(output).not.toContain("- [Alpha](");
        expect(output).toContain("- [Beta](https://www.youtube.com/watch?v=video-b)");
    });


    it("keeps published lists out of llms.txt and points to llms-full.txt", () => {
        const output = buildLlmContext(data());

        expect(output).toContain("## Full context");
        expect(output).toContain("- Complete published games and DLC walkthrough lists: /llms-full.txt");
        expect(output).not.toContain("## Published games");
        expect(output).not.toContain("## Published DLCs");
        expect(output).not.toContain("- [Alpha](https://www.youtube.com/playlist?list=playlist-a)");
    });

    it("lists published DLCs alphabetically and disambiguates duplicate titles by platform", () => {
        const output = buildLlmFullContext(data());
        const alpha = "- [Alpha DLC](https://www.youtube.com/playlist?list=dlc-playlist-a)";
        const zeta = "- [Zeta DLC](https://www.youtube.com/watch?v=dlc-video-z)";

        expect(output).toContain(alpha);
        expect(output).toContain(zeta);
        expect(output.indexOf(alpha)).toBeLessThan(output.indexOf(zeta));
        expect(output).toContain("- [Duplicate DLC (PSP)](https://www.youtube.com/watch?v=dlc-duplicate-video)");
        expect(output).toContain("- [Duplicate DLC (PC)](https://www.youtube.com/playlist?list=dlc-duplicate-playlist)");
    });
    it("writes summary and full documents from the catalog source files", async () => {
        const directory = await mkdtemp(join(tmpdir(), "llms-extractor-"));
        temporaryDirectories.push(directory);
        const sourceData = data();
        const paths = {} as LlmContextSourcePaths;
        for (const name of ["games", "dlcs", "platforms", "stats", "backlog", "planning"] as const) {
            paths[name] = join(directory, `${name}.json`);
            await writeFile(paths[name], JSON.stringify(sourceData[name]), "utf-8");
        }
        const outputPaths = {
            summary: join(directory, "src/app/llms.txt/llms.txt"),
            full: join(directory, "src/app/llms-full.txt/llms-full.txt"),
        };
        await Promise.all([
            mkdir(join(directory, "src/app/llms.txt"), {recursive: true}),
            mkdir(join(directory, "src/app/llms-full.txt"), {recursive: true}),
        ]);

        await extractAndSaveLlmContext(outputPaths, paths);

        const [summary, full] = await Promise.all([
            readFile(outputPaths.summary, "utf-8"),
            readFile(outputPaths.full, "utf-8"),
        ]);
        expect(summary).toContain("Published games: 14");
        expect(summary).toContain("Backlog candidates: 3");
        expect(summary).toContain("Planned items: 2");
        expect(summary).toContain("/llms-full.txt");
        expect(summary).not.toContain("## Published games");
        expect(summary).not.toContain("## Published DLCs");
        expect(full).toContain("- [Alpha](https://www.youtube.com/playlist?list=playlist-a)");
        expect(full).toContain("- [Alpha DLC](https://www.youtube.com/playlist?list=dlc-playlist-a)");
        expect(full).toContain("## Published DLCs");
        for (const path of publicPaths) expect(full).toContain(`- ${path}:`);
        expect(full).not.toContain(": undefined");
        expect(full).toContain("/series/:id: View games associated with a specific series.");
        expect(full).toContain("/games/:id/dlcs: View downloadable-content walkthroughs associated with a specific parent game.");
        expect(full).toContain("/games/:id: View details about a published game.");
        expect(full).toContain("/dlcs/:id: View details about an individual DLC walkthrough.");
        expect(full).toContain("/planning/:id: View details about a planned game.");
        expect(full).toContain("/backlog/:id: View details about a backlog candidate.");
        expect(full).not.toContain("/games/series");
        expect(full).not.toContain("/games/dlcs");
        expect(full).not.toContain("/games/detail/:id");
    });

});
