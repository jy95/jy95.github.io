"use client";

// UI
import Box from "@mui/material/Box";
import DistributionHeader from "./DistributionHeader"
import DistributionSegments from "./DistributionSegments";

// Types
import type { RawType, BackgroundColor } from "./index";
import type { TierCategoryKey as RelatedGameTier } from "@/types/tierList";

export interface TierStatProps<T extends RawType> {
    data: Partial<Record<RelatedGameTier, T[]>>;
    categoryColors: Record<string, BackgroundColor>;
}

export default function DistributionBar<T extends RawType>({ data, categoryColors }: TierStatProps<T>) {

    // Let find out how many games we have
    const totalGames = Object.values(data).flat().length;

    // Useless to display this bar if no games
    if (totalGames === 0) {
        return (<></>);
    }

    return (
        <Box sx={{ width: '100%', mb: 4 }}>
            <DistributionHeader totalGames={totalGames} />
            <DistributionSegments categoryColors={categoryColors} totalGames={totalGames} data={data}/>
        </Box>
    )

}
