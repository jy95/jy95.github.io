"use client";

import Grid from "@mui/material/Grid";
import { CardGrid } from "@/features/games/components/CardGrid";
import LoadingButton from "@/app/[locale]/games/_client/LoadingButton";
import type { SelectionCategory } from "@/domain/selection/types";
import EntityGamesHeader from "./EntityGamesHeader";
import EntityGamesSortSelect from "./EntityGamesSortSelect";
import { SORT_OPTIONS } from "./gameSorting";
import type { EntityGamesDetailLabels } from "./entityGamesDetailLabels";
import type { GameSort, TieredCardGame } from "./gameSorting";
import { useSortedPagedGames } from "./useSortedPagedGames";

type Props = {
    name: string; games: TieredCardGame[]; imagePath?: string; countLabel?: string; onBack: () => void;
    labels: EntityGamesDetailLabels; category?: SelectionCategory; sortOptions?: readonly GameSort[];
};

export default function EntityGamesDetail({ name, games, imagePath, countLabel, onBack, labels, category = "games", sortOptions = SORT_OPTIONS }: Props) {
    const { sort, setSort, visible, hasMore, loadMore } = useSortedPagedGames(games);
    return <>
        <EntityGamesHeader name={name} imagePath={imagePath} countLabel={countLabel} onBack={onBack} labels={labels} />
        <EntityGamesSortSelect sort={sort} sortOptions={sortOptions} labels={labels} onChange={setSort} />
        <CardGrid category={category} items={visible} size={{ xs: 6, md: 4, lg: 2 }} />
        {hasMore && <Grid container sx={{ justifyContent: "center" }}><LoadingButton onClick={loadMore} label={labels.loadMore} /></Grid>}
    </>;
}
