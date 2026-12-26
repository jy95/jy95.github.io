"use client";

// UI
import Box from "@mui/material/Box";
import DistributionSegment from "./DistributionSegment";

// Types
import type { TierStatProps } from "./DistributionBar";
import type { RawType } from "./index";
import type { TierCategoryKey } from "@/types/tierList";

type DistributionSegmentsProps = TierStatProps<RawType> & {
    categories: TierCategoryKey[];
    totalGames: number;
};

export default function DistributionSegments({ data, categories, categoryColors, totalGames }: DistributionSegmentsProps) {
    const categoryOrder = new Map(categories.map((category, index) => [category, index]));
    const sortedEntries = Object.entries(data).sort(([a], [b]) =>
        (categoryOrder.get(a as TierCategoryKey) ?? Infinity) -
        (categoryOrder.get(b as TierCategoryKey) ?? Infinity)
    );

    return (
        <Box
            sx={{
                display: 'flex',
                height: 12,
                borderRadius: 2,
                overflow: 'hidden',
                backgroundColor: 'divider'
            }}
        >
            {sortedEntries.map(([slugKey, games = []]) => {
                const count = games.length;
                const percentage = (count / totalGames) * 100;

                return (
                    <DistributionSegment
                        key={slugKey}
                        tierSlug={slugKey as TierCategoryKey}
                        percentage={percentage}
                        count={count}
                        categoryColors={categoryColors}
                    />
                );
            })}
        </Box>
    );
}
