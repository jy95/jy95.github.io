"use client";

import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { CardMediaImage } from "@/components/common/CardMediaImage";
import type { EntityGamesDetailLabels } from "./entityGamesDetailLabels";

type Props = {
    name: string;
    imagePath?: string;
    countLabel?: string;
    onBack: () => void;
    labels: Pick<EntityGamesDetailLabels, "back">;
};

export default function EntityGamesHeader({ name, imagePath, countLabel, onBack, labels }: Props) {
    return (
        <Box data-testid="entity-header" sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1, minWidth: 0 }}>
            <IconButton aria-label={labels.back} onClick={onBack}><ArrowBackIcon /></IconButton>
            {imagePath && <Box sx={{ width: 120 }}><CardMediaImage src={imagePath} alt={name} ratio="square" objectFit="contain" /></Box>}
            <Typography variant="h5" sx={{ overflowWrap: "anywhere", minWidth: 0 }}>{name}</Typography>
            {countLabel && <Typography>{countLabel}</Typography>}
        </Box>
    );
}
