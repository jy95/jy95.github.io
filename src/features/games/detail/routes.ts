import type { SelectionCategory } from "@/domain/selection/types";
import type { Href } from "@/i18n/routing";

const gameDetailPaths: Record<SelectionCategory, string> = {
    games: "/games",
    dlcs: "/dlcs",
    planning: "/planning",
    backlog: "/backlog",
};

const gameDetailHrefBuilders: Record<SelectionCategory, (id: string) => Href> = {
    games: id => ({ pathname: "/games/[id]", params: { id } }),
    dlcs: id => ({ pathname: "/dlcs/[id]", params: { id } }),
    planning: id => ({ pathname: "/planning/[id]", params: { id } }),
    backlog: id => ({ pathname: "/backlog/[id]", params: { id } }),
};

export function gameDetailPath(resource: SelectionCategory, id: string): string {
    return `${gameDetailPaths[resource]}/${encodeURIComponent(id)}`;
}

export function gameDetailHref(category: SelectionCategory, id: string): Href {
    return gameDetailHrefBuilders[category](id);
}

export function isGameDetailPathname(pathname: string): boolean {
    return /^\\/(?:fr\\/|en\\/)?(?:games\\/(?!series(?:\\/|$)|dlcs(?:\\/|$)|random(?:\\/|$))[^/]+|dlcs\\/[^/]+|planning\\/[^/]+|backlog\\/[^/]+)\\/?$/.test(pathname);
}
