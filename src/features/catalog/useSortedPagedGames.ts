import { useMemo, useState } from "react";
import { usePagedSlice } from "@/hooks/usePagedSlice";
import { compareGames } from "./gameSorting";
import type { GameSort, TieredCardGame } from "./gameSorting";

const PAGE_SIZE = 12;

export function useSortedPagedGames(games: TieredCardGame[]) {
    const [sort, setSort] = useState<GameSort>("titleAsc");
    const sorted = useMemo(() => [...games].sort((a, b) => compareGames(a, b, sort)), [games, sort]);
    const { visible, hasMore, loadMore } = usePagedSlice(sorted, PAGE_SIZE);

    return { sort, setSort, visible, hasMore, loadMore };
}
