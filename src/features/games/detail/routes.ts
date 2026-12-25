import type { SelectionCategory } from "@/domain/selection/types";
import type { Href } from "@/i18n/routing";

const gameDetailRoutes: readonly {
    category: SelectionCategory;
    path: string;
    href: (id: string) => Href;
}[] = [
    { category: "games", path: "/games", href: id => ({ pathname: "/games/[id]", params: { id } }) },
    { category: "dlcs", path: "/dlcs", href: id => ({ pathname: "/dlcs/[id]", params: { id } }) },
    { category: "planning", path: "/planning", href: id => ({ pathname: "/planning/[id]", params: { id } }) },
    { category: "backlog", path: "/backlog", href: id => ({ pathname: "/backlog/[id]", params: { id } }) },
];

export function gameDetailPath(resource: SelectionCategory, id: string): string {
    const route = gameDetailRoutes.find(item => item.category === resource);

    if (!route) throw new Error(`Unknown game detail category: ${resource}`);

    return `${route.path}/${encodeURIComponent(id)}`;
}

export function gameDetailHref(category: SelectionCategory, id: string): Href {
    const route = gameDetailRoutes.find(item => item.category === category);

    if (!route) throw new Error(`Unknown game detail category: ${category}`);

    return route.href(id);
}

export function isGameDetailPathname(pathname: string): boolean {
    return /^\/(?:fr\/|en\/)?(?:games\/(?!series(?:\/|$)|dlcs(?:\/|$)|random(?:\/|$))[^/]+|dlcs\/[^/]+|planning\/[^/]+|backlog\/[^/]+)\/?$/.test(pathname);
}
