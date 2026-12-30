import { timeToSeconds } from "@/domain/games";
import categories from "@/app/api/tier-lists/categories/categories.json";
import type { CardGame } from "@/domain/games";

export type TieredCardGame = CardGame & { tierCategory?: string | null };

export const SORT_OPTIONS = ["titleAsc", "titleDesc", "durationAsc", "durationDesc", "tierAsc", "tierDesc"] as const;
export const UNRANKED_SORT_OPTIONS = ["titleAsc", "titleDesc", "durationAsc", "durationDesc"] as const;
export type GameSort = typeof SORT_OPTIONS[number];

type Comparator = (first: TieredCardGame, second: TieredCardGame) => number;

const tierOrder = new Map(categories.map(({ slug, display_order }) => [slug, display_order]));
const tierRank = (game: TieredCardGame) => tierOrder.get(game.tierCategory ?? "") ?? Number.MAX_SAFE_INTEGER;

const compareText = (selector: (game: TieredCardGame) => string): Comparator =>
    (a, b) => selector(a).localeCompare(selector(b));

const compareNumber = (selector: (game: TieredCardGame) => number): Comparator =>
    (a, b) => selector(a) - selector(b);

const reverse = (comparator: Comparator): Comparator =>
    (first, second) => comparator(second, first);

const compareByTitle = compareText(game => game.title);
const compareById = compareText(game => game.id);

const comparators = {
    titleAsc: compareByTitle,
    titleDesc: reverse(compareByTitle),
    durationAsc: compareNumber(game => timeToSeconds(game.duration)),
    durationDesc: reverse(compareNumber(game => timeToSeconds(game.duration))),
    tierAsc: compareNumber(tierRank),
    tierDesc: reverse(compareNumber(tierRank)),
} satisfies Record<GameSort, Comparator>;

export function compareGames(first: TieredCardGame, second: TieredCardGame, sort: GameSort): number {
    const requestedComparators: Comparator[] = [
        comparators[sort],
        compareByTitle,
        compareById,
    ];

    for (const compare of requestedComparators) {
        const result = compare(first, second);
        if (result !== 0) return result;
    }

    return 0;
}