import {readFile, writeFile} from "node:fs/promises";

import {buildLlmContext, buildLlmFullContext} from "./llms/document";
import type {LlmContextData, LlmContextOutputPaths, LlmContextSourcePaths} from "./llms/types";

export {buildLlmContext, buildLlmFullContext} from "./llms/document";
export type {LlmContextData, LlmContextOutputPaths, LlmContextSourcePaths} from "./llms/types";

const readJson = async <T>(path: string): Promise<T> =>
    JSON.parse(await readFile(path, "utf-8")) as T;

export async function extractAndSaveLlmContext(
    outputPaths: LlmContextOutputPaths,
    sourcePaths: LlmContextSourcePaths,
): Promise<void> {
    const [games, dlcs, platforms, stats, backlog, planning] = await Promise.all([
        readJson<LlmContextData["games"]>(sourcePaths.games),
        readJson<LlmContextData["dlcs"]>(sourcePaths.dlcs),
        readJson<LlmContextData["platforms"]>(sourcePaths.platforms),
        readJson<LlmContextData["stats"]>(sourcePaths.stats),
        readJson<LlmContextData["backlog"]>(sourcePaths.backlog),
        readJson<LlmContextData["planning"]>(sourcePaths.planning),
    ]);
    const data = {games, dlcs, platforms, stats, backlog, planning};

    await Promise.all([
        writeFile(outputPaths.summary, `${buildLlmContext(data)}\n`, "utf-8"),
        writeFile(outputPaths.full, `${buildLlmFullContext(data)}\n`, "utf-8"),
    ]);
    console.log(`${outputPaths.summary} and ${outputPaths.full} successfully written`);
}
