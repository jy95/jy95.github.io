import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { buildCardGame } from "../src/domain/games";
import type { RawGame } from "../src/domain/games/types";
import { COVER_PATHS } from "../src/domain/games/coverPaths";
import type { BacklogEntry, PlanningEntry } from "../src/domain/games/details";
import type { SelectionEntry } from "../src/domain/selection/types";

type RawPublishedGame = RawGame & { genres: number[] };
type StoredDlcGroup = { dlcs: (RawGame & { id: number })[] };
type StoredBacklogEntry = Omit<BacklogEntry, "id" | "imagePath"> & { id: number };

type GeneratorPaths = {
    games: string;
    backlog: string;
    dlcs: string;
    planning: string;
};

function createPublishedEntry(rawGame: RawGame, category: "games" | "dlcs"): SelectionEntry {
    const game = buildCardGame(rawGame, COVER_PATHS.games);
    return { source: "published", category, game, selectionId: game.id };
}

function createPlanningEntry(rawGame: RawGame): SelectionEntry {
    const game: PlanningEntry = {
        ...buildCardGame(rawGame, COVER_PATHS.games),
        status: Object.hasOwn(rawGame, "endAt") ? "RECORDED" : "PENDING",
    };

    return { source: "planning", game, selectionId: game.id, category: "planning" };
}

function createBacklogEntry(rawGame: StoredBacklogEntry): SelectionEntry {
    const game: BacklogEntry = {
        ...rawGame,
        id: String(rawGame.id),
        imagePath: `${COVER_PATHS.backlog}/${rawGame.id}/cover.webp`,
    };

    return { source: "backlog", game, selectionId: game.id, category: "backlog" };
}

async function readJson<T>(path: string): Promise<T> {
    return JSON.parse(await readFile(path, "utf-8")) as T;
}

async function writeEntry(outputDirectory: string, entry: SelectionEntry): Promise<void> {
    const categoryDirectory = resolve(outputDirectory, entry.category);
    await mkdir(categoryDirectory, { recursive: true });

    await writeFile(
        resolve(categoryDirectory, `${encodeURIComponent(entry.selectionId)}.json`),
        `${JSON.stringify(entry)}\n`,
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

    const entries: SelectionEntry[] = [
        ...games.map(game => createPublishedEntry(game, "games")),
        ...backlog.map(createBacklogEntry),
        ...dlcGroups.flatMap(group => group.dlcs.map(dlc => createPublishedEntry(dlc, "dlcs"))),
        ...planning.map(createPlanningEntry),
    ];

    const writtenIds = new Set<string>();
    for (const entry of entries) {
        const key = `${entry.category}/${entry.selectionId}`;
        if (writtenIds.has(key)) continue;

        writtenIds.add(key);
        await writeEntry(outputDirectory, entry);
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
