import { cachedJson } from "@/lib/http/cachedJson";

export async function GET() {
    const { default: tierLists } = await import("./games.json");
    const gamesByCategory = Object.fromEntries(
        Object.entries(tierLists).map(([category, entries]) => [
            category,
            entries.map(({ game }) => game),
        ])
    );

    return cachedJson(gamesByCategory, {
        headers: { "Cache-Control": "no-store" }
    });
}
