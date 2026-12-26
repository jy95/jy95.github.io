import Box from "@mui/material/Box";
import { TierRow } from "./TierRow";
import type { RawType, GameRender, BackgroundColor } from "./index";
import type { TierCategoryKey } from "@/types/tierList";

interface TierListBoardProps<T extends RawType> {
    categories: TierCategoryKey[];
    data: Partial<Record<TierCategoryKey, T[]>>;
    categoryColors: Record<string, BackgroundColor>;
    GameRender: GameRender<T>;
    skipEmptyCategories?: boolean;
}

export function TierListBoard<T extends RawType>({
    categories,
    data,
    categoryColors,
    GameRender,
    skipEmptyCategories = false
}: TierListBoardProps<T>) {
    const gamesByCategory = new Map<TierCategoryKey, T[]>(Object.entries(data) as [TierCategoryKey, T[]][]);
    const colorsByCategory = new Map<string, BackgroundColor>(Object.entries(categoryColors));

    const visibleCategories = skipEmptyCategories
        ? categories.filter((slug) => (gamesByCategory.get(slug)?.length ?? 0) > 0)
        : categories;

    return (
        <Box data-testid="tier-list-board" sx={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
            {visibleCategories.map((categorySlug) => (
                <TierRow
                    key={categorySlug}
                    slugKey={categorySlug}
                    items={gamesByCategory.get(categorySlug) ?? []}
                    slugColor={colorsByCategory.get(categorySlug) ?? "grey"}
                    GameRender={GameRender}
                />
            ))}
        </Box>
    );
}
