import type { SelectionCategory } from "@/domain/selection/types";
import type { Href } from "@/i18n/routing";

type GameDetailRoute = {
    path: string;
    href: Exclude<Href, string>;
};

const GAME_DETAIL_ROUTES: ReadonlyMap<SelectionCategory, GameDetailRoute> = new Map<SelectionCategory, GameDetailRoute>([
    ["games", { path: "/games", href: { pathname: "/games/[id]", params: { id: "" } } }],
    ["dlcs", { path: "/dlcs", href: { pathname: "/dlcs/[id]", params: { id: "" } } }],
    ["planning", { path: "/planning", href: { pathname: "/planning/[id]", params: { id: "" } } }],
    ["backlog", { path: "/backlog", href: { pathname: "/backlog/[id]", params: { id: "" } } }],
]);

const missingGameDetailRoute = (): never => { throw new TypeError("Unknown game detail category"); };

export function gameDetailPath(resource: SelectionCategory, id: string): string {
    const route = GAME_DETAIL_ROUTES.get(resource) ?? missingGameDetailRoute();
    return `${route.path}/${encodeURIComponent(id)}`;
}

export function gameDetailHref(category: SelectionCategory, id: string): Href {
    const route = GAME_DETAIL_ROUTES.get(category) ?? missingGameDetailRoute();
    return { ...route.href, params: { id } } as Href;
}

export function isGameDetailPathname(pathname: string): boolean {
    return /^\/(?:fr\/|en\/)?(?:games\/(?!series(?:\/|$)|dlcs(?:\/|$)|random(?:\/|$))[^/]+|dlcs\/[^/]+|planning\/[^/]+|backlog\/[^/]+)\/?$/.test(pathname);
}
