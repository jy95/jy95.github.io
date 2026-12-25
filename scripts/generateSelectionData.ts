import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { buildCardGame } from "../src/domain/games";
import type { RawGame, CardGame } from "../src/domain/games/types";
import { COVER_PATHS } from "../src/domain/games/coverPaths";
import type { BacklogEntry, PlanningEntry } from "../src/domain/games/details";
import type { SelectionCategory } from "../src/domain/selection/categories";

type RawPublishedGame = RawGame & { genres: number[] };
type StoredDlcGroup = { dlcs: (RawGame & { id: number })[] };
type StoredBacklogEntry = Omit<BacklogEntry, "id" | "imagePath"> & { id: number };
type SelectionGame = CardGame | PlanningEntry | BacklogEntry;

type GeneratorPaths = {
    games: string;
    backlog: string;
    dlcs: string;
    planning: string;
};

function createPublishedGame(rawGame: RawGame): CardGame {
    return buildCardGame(rawGame, COVER_PATHS.games);
}

function createPlanningGame(rawGame: RawGame): PlanningEntry {
    return {
        ...createPublishedGame(rawGame),
        status: Object.hasOwn(rawGame, "endAt") ? "RECORDED" : "PENDING",
    };
}

function createBacklogGame(rawGame: StoredBacklogEntry): BacklogEntry {
    return {
        ...rawGame,
        id: String(rawGame.id),
        imagePath: `${COVER_PATHS.backlog}/${rawGame.id}/cover.webp`,
    };
}

async function readJson<T>(path: string): Promise<T> {
    return JSON.parse(await readFile(path, "utf-8")) as T;
}

async function writeEntry(
    outputDirectory: string,
    category: SelectionCategory,
    game: SelectionGame
): Promise<void> {
    const categoryDirectory = resolve(outputDirectory, category);
    await mkdir(categoryDirectory, { recursive: true });

    await writeFile(
        resolve(categoryDirectory, `${encodeURIComponent(game.id)}.json`),
        `${JSON.stringify(game)}\n`,
        "utf-8"
    );
}

/** Generates one public JSON resource for every selectable item. */
export async function generateSelectionData(
    paths: GeneratorPaths,
    outputDirectory = resolve(process.cwd(), "public/selection-data")
): Promise<void> {
    await rm(outputDirectory, { recursive: true, force: true });
    await mkdir(outputDirectory, { recursive: true });

    const [games, backlog, dlcGroups, planning] = await Promise.all([
        readJson<RawPublishedGame[]>(paths.games),
        readJson<StoredBacklogEntry[]>(paths.backlog),
        readJson<StoredDlcGroup[]>(paths.dlcs),
        readJson<RawGame[]>(paths.planning),
    ]);

    const entries: { category: SelectionCategory; game: SelectionGame }[] = [
        ...games.map(game => ({ category: "games" as const, game: createPublishedGame(game) })),
        ...backlog.map(game => ({ category: "backlog" as const, game: createBacklogGame(game) })),
        ...dlcGroups.flatMap(group => group.dlcs.map(dlc => ({
            category: "dlcs" as const,
            game: createPublishedGame(dlc),
        }))),
        ...planning.map(game => ({ category: "planning" as const, game: createPlanningGame(game) })),
    ];

    const writtenIds = new Set<string>();
    for (const entry of entries) {
        const key = `${entry.category}/${entry.game.id}`;
        if (writtenIds.has(key)) continue;

        writtenIds.add(key);
        await writeEntry(outputDirectory, entry.category, entry.game);
    }

    console.log(`Generated ${writtenIds.size} selection entries in ${outputDirectory}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const root = process.cwd();
    await generateSelectionData({
        games: resolve(root, "src/app/api/games/games.json"),
        backlog: resolve(root, "src/app/api/backlog/backlog.json"),
        dlcs: resolve(root, "src/app/api/dlcs/dlcs.json"),
        planning: resolve(root, "src/app/api/planning/planning.json"),
    });
}
