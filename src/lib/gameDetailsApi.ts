import { NextResponse } from "next/server";
import { cachedJson } from "@/lib/http/cachedJson";
import { resolveGameDetailsFor } from "@/lib/gameDetails";
import type { GameDetailsResource } from "@/domain/games/details";

export function createGameDetailsGet(resource: GameDetailsResource) {
    return async (_request: Request, { params }: { params: Promise<{ id: string }> }) => {
        const { id } = await params;
        const details = await resolveGameDetailsFor(resource, id);
        if (!details) return NextResponse.json({ error: "Game not found" }, { status: 404 });
        return cachedJson(details);
    };
}
