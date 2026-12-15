"use client";

import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import type { EntityGamesDetailLabels } from "./entityGamesDetailLabels";
import type { GameSort } from "./gameSorting";

type Props = {
    sort: GameSort;
    sortOptions: readonly GameSort[];
    labels: Pick<EntityGamesDetailLabels, "sort" | "options">;
    onChange: (sort: GameSort) => void;
};

export default function EntityGamesSortSelect({ sort, sortOptions, labels, onChange }: Props) {
    return (
        <Box data-testid="entity-sort-controls" sx={{ display: "flex", justifyContent: "flex-end", flexWrap: "wrap", gap: 1 }}>
            <TextField select slotProps={{ select: { native: true } }} label={labels.sort} value={sort}
                onChange={event => {
                    const option = sortOptions.find(option => option === event.target.value);
                    if (option) onChange(option);
                }}>
                {sortOptions.map(option => <option key={option} value={option}>{labels.options[option]}</option>)}
            </TextField>
        </Box>
    );
}
