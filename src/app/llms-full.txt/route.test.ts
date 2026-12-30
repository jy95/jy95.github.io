import {readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {describe, expect, it} from "vitest";

import {GET} from "./route";

describe("llms-full.txt route", () => {
    it("serves the generated full LLM context as plain text", async () => {
        const expected = await readFile(
            resolve(process.cwd(), "src/app/llms-full.txt/llms-full.txt"),
            "utf-8",
        );
        const response = await GET();

        expect(response.status).toBe(200);
        expect(response.headers.get("content-type")).toBe("text/plain; charset=utf-8");
        await expect(response.text()).resolves.toBe(expected);
    });
});
