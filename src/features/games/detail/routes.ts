import type { SelectionCategory } from "@/domain/selection/types";
import type { Href } from "@/i18n/routing";

const GAME_DETAIL_PATHS: Record<SelectionCategory, string> = {
    games: "/games",
    dlcs: "/dlcs",
    planning: "/planning",
    backlog: "/backlog",
};

export function gameDetailPath(resource: SelectionCategory, id: string): string {
    const encodedId = encodeURIComponent(id);
    return `${GAME_DETAIL_PATHS[resource]}/${encodedId}`;
}

export function gameDetailHref(category: SelectionCategory, id: string): Href {
    switch (category) {
        case "games": return { pathname: "/games/[id]", params: { id } };
        case "dlcs": return { pathname: "/dlcs/[id]", params: { id } };
        case "planning": return { pathname: "/planning/[id]", params: { id } };
        case "backlog": return { pathname: "/backlog/[id]", params: { id } };
    }
}

export function isGameDetailPathname(pathname: string): boolean {
    return /^\/(?:fr\/|en\/)?(?:games\/(?!series(?:\/|$)|dlcs(?:\/|$)|random(?:\/|$))[^/]+|dlcs\/[^/]+|planning\/[^/]+|backlog\/[^/]+)\/?$/.test(pathname);
}
