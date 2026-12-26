import { useState } from "react";
import { useGetSortedCategoriesQuery } from "@/redux/services/tierListAPI";

import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";

import { TierListControls } from "./TierListControls";
import { TierListBoard } from "./TierListBoard";
import DistributionBar from "./DistributionBar";
import DisclaimerAccordion from "./DisclaimerAccordion";
import { QueryBoundary } from "@/components/common/QueryBoundary";

import type { RawType, GameRender, BackgroundColor } from "./index";
import type { TierCategoryKey } from "@/types/tierList";

export interface TierListsProps<T extends RawType> {
    data?: Partial<Record<TierCategoryKey, T[]>>;
    isLoadingData?: boolean;
    GameRender: GameRender<T>;
    categoryColors?: Record<string, BackgroundColor>;
    skipEmptyCategories?: boolean;
}

export function TierLists<T extends RawType>({ 
    data = {}, 
    isLoadingData = false, 
    GameRender, 
    categoryColors = {
        'tier_masterpiece': '#FF6B6B',    
        'tier_excellent': '#FF8C42',      
        'tier_good': '#6BCB77',           
        'tier_average': '#FFD93D',
        'tier_poor': '#4D96FF',           // blue
        'tier_bad': '#9D4EDD',            // purple
        'tier_not_evaluated': '#A0A0A0',  
    },
    skipEmptyCategories = false,
}: TierListsProps<T>) {

    // local state for sorting
    const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

    // API call for categories
    const {
        data: categories,
        isLoading: isLoadingCategories,
        error: categoriesError,
        refetch: refetchCategories,
    } = useGetSortedCategoriesQuery(sortOrder);
    const toggleSort = () => { setSortOrder(prev => (prev === "asc" ? "desc" : "asc")); };

    // When loading
    if (isLoadingData || isLoadingCategories) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '200px' }}>
                <CircularProgress />
            </Box>
        );
    }

    return (
        <QueryBoundary error={categoriesError} isLoading={false} data={categories} onRetry={refetchCategories}>
            {categories => categories.length === 0 ? null : <>
                <TierListControls
                    sortOrder={sortOrder}
                    onToggleSort={toggleSort}
                />
                <DistributionBar
                    categoryColors={categoryColors}
                    data={data}
                />
                <DisclaimerAccordion categoryColors={categoryColors}/>
                <TierListBoard
                    categories={categories}
                    data={data}
                    categoryColors={categoryColors}
                    GameRender={GameRender}
                    skipEmptyCategories={skipEmptyCategories}
                />
            </>}
        </QueryBoundary>
    )

}
