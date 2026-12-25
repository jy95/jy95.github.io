import type { RelatedGameEntry } from "@/domain/discovery/relatedGames";
import { api } from "./api";

export const relatedGamesAPI = api.injectEndpoints({
    endpoints: (builder) => ({
        getRelatedGames: builder.query<RelatedGameEntry[], string>({
            queryFn: async (gameId, { signal }) => {
                try {
                    const response = await fetch(`/related-games/${encodeURIComponent(gameId)}.json`, { signal });
                    if (response.status === 404) return { data: [] };
                    if (!response.ok) return { error: { status: response.status, data: await response.text() } };
                    return { data: await response.json() as RelatedGameEntry[] };
                } catch (error) {
                    return { error: { status: "FETCH_ERROR", error: error instanceof Error ? error.message : "Unknown fetch error" } };
                }
            },
        }),
    }),
});

export const { useGetRelatedGamesQuery } = relatedGamesAPI;
