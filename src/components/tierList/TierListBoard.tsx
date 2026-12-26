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
    const visibleCategories = skipEmptyCategories
        ? categories.filter((slug) =>
              Object.prototype.hasOwnProperty.call(data, slug) && (data[slug]?.length ?? 0) > 0
          )
        : categories;

    return (
        <Box data-testid="tier-list-board" sx={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
            {visibleCategories.map((categorySlug) => {
                const itemsForCategory = Object.prototype.hasOwnProperty.call(data, categorySlug)
                    ? data[categorySlug] ?? []
                    : [];
                const slugColor = Object.prototype.hasOwnProperty.call(categoryColors, categorySlug)
                    ? categoryColors[categorySlug]
                    : "grey";

                return (
                    <TierRow
                        key={categorySlug}
                        slugKey={categorySlug}
                        items={itemsForCategory}
                        slugColor={slugColor}
                        GameRender={GameRender}
                    />
                );
            })}
        </Box>
    );
}