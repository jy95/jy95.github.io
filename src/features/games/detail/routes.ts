import type { SelectionCategory } from "@/domain/selection/types";
import type { Href } from "@/i18n/routing";

type GameDetailRoute = {
    path: string;
    href: (id: string) => Href;
};

const GAME_DETAIL_ROUTES: ReadonlyMap<SelectionCategory, GameDetailRoute> = new Map<SelectionCategory, GameDetailRoute>([
    ["games", { path: "/games", href: id => ({ pathname: "/games/[id]", params: { id } }) }],
    ["dlcs", { path: "/dlcs", href: id => ({ pathname: "/dlcs/[id]", params: { id } }) }],
    ["planning", { path: "/planning", href: id => ({ pathname: "/planning/[id]", params: { id } }) }],
    ["backlog", { path: "/backlog", href: id => ({ pathname: "/backlog/[id]", params: { id } }) }],
]);

export function gameDetailPath(resource: SelectionCategory, id: string): string {
    return `${GAME_DETAIL_ROUTES.get(resource)!.path}/${encodeURIComponent(id)}`;
}

export function gameDetailHref(category: SelectionCategory, id: string): Href {
    return GAME_DETAIL_ROUTES.get(category)!.href(id);
}

export function isGameDetailPathname(pathname: string): boolean {
    return /^\/(?:fr\/|en\/)?(?:games\/(?!series(?:\/|$)|dlcs(?:\/|$)|random(?:\/|$))[^/]+|dlcs\/[^/]+|planning\/[^/]+|backlog\/[^/]+)\/?$/.test(pathname);
}
