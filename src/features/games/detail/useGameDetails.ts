"use client";

import { useGetGameDetailsQuery } from "@/redux/services/gamesAPI";
import type { GameDetailsResource } from "@/domain/games/details";

export function useGameDetails(id: string, resource?: GameDetailsResource) {
    const query = useGetGameDetailsQuery({ id, resource });

    return {
        data: query.currentData,
        error: query.error,
        isLoading: query.isFetching && !query.currentData,
        isMissing: query.isError && "status" in query.error && query.error.status === 404,
        refetch: query.refetch,
    };
}
