"use client";

// UI
import Box from "@mui/material/Box";
import DistributionHeader from "./DistributionHeader";
import DistributionSegments from "./DistributionSegments";

// Types
import type { RawType, BackgroundColor } from "./index";
import type { TierCategoryKey } from "@/types/tierList";

export interface TierStatProps<T extends RawType> {
    data: Partial<Record<TierCategoryKey, T[]>>;
    categoryColors: Record<string, BackgroundColor>;
}

type DistributionBarProps<T extends RawType> = TierStatProps<T> & {
    categories: TierCategoryKey[];
};

export default function DistributionBar<T extends RawType>({ data, categories, categoryColors }: DistributionBarProps<T>) {
    const totalGames = Object.values(data).flat().length;

    if (totalGames === 0) {
        return <></>;
    }

    return (
        <Box sx={{ width: '100%', mb: 4 }}>
            <DistributionHeader totalGames={totalGames} />
            <DistributionSegments
                categories={categories}
                categoryColors={categoryColors}
                totalGames={totalGames}
                data={data}
            />
        </Box>
    );
}
