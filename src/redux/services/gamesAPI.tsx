import { normalizeGameFilters, filtersToSearchParams } from '@/lib/gamesFilterUtils';
import type { ResponseBody as GamesResponse } from "@/app/api/games/route";
import type { GameFilters } from "@/types/gamesFilters"
import type { GameDetailsResource, GameDetailsResponse } from "@/domain/games/details";
import { api } from "./api"

type GamesQueryArgs = {
    filters: GameFilters,
    pageSize: number,
}
type GameDetailsQueryArgs = { id: string; resource: GameDetailsResource };

const GAME_DETAILS_ENDPOINTS: ReadonlyMap<GameDetailsResource, string> =
    new Map<GameDetailsResource, string>([
        ['games', '/games/'],
        ['dlcs', '/dlcs/items/'],
        ['planning', '/planning/'],
        ['backlog', '/backlog/'],
    ]);

const missingGameDetailsEndpoint = (): never => { throw new TypeError("Unknown game detail resource"); };

function gameDetailsUrl({ id, resource }: GameDetailsQueryArgs) {
    const endpoint = GAME_DETAILS_ENDPOINTS.get(resource) ?? missingGameDetailsEndpoint();
    return `${endpoint}${encodeURIComponent(id)}`;
}

export const gamesAPI = api.injectEndpoints({
    endpoints: (builder) => ({
        getGameDetails: builder.query<GameDetailsResponse, GameDetailsQueryArgs>({
            query: gameDetailsUrl,
        }),
        getGames: builder.infiniteQuery<GamesResponse, GamesQueryArgs, number>({
            serializeQueryArgs: ({ queryArgs }) => ({
                pageSize: queryArgs.pageSize,
                filters: normalizeGameFilters(queryArgs.filters),
            }),
            infiniteQueryOptions: {
                initialPageParam: 1,
                getNextPageParam: (lastPage, _, lastPageParam) => lastPageParam < lastPage.total_pages
                    ? lastPageParam + 1
                    : undefined,
            },
            query({ queryArg, pageParam }) {
                const searchParams = filtersToSearchParams(queryArg.filters);
                searchParams.append("page", pageParam.toString());
                searchParams.append("pageSize", queryArg.pageSize.toString());

                return `/games?${searchParams.toString()}`;
            }
        })
    })
});

export const { useGetGamesInfiniteQuery, useGetGameDetailsQuery } = gamesAPI;
