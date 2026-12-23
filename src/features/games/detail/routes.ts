import type { SelectionCategory } from "@/domain/selection/types";
import type { Href } from "@/i18n/routing";

export function gameDetailPath(resource: SelectionCategory, id: string): string {
    const encodedId = encodeURIComponent(id);
    switch (resource) {
        case "games": return `/games/${encodedId}`;
        case "dlcs": return `/games/dlcs/item/${encodedId}`;
        case "planning": return `/planning/${encodedId}`;
        case "backlog": return `/backlog/${encodedId}`;
    }
}

export function gameDetailHref(category: SelectionCategory, id: string): Href {
    switch (category) {
        case "games": return { pathname: "/games/[id]", params: { id } };
        case "dlcs": return { pathname: "/games/dlcs/item/[id]", params: { id } };
        case "planning": return { pathname: "/planning/[id]", params: { id } };
        case "backlog": return { pathname: "/backlog/[id]", params: { id } };
    }
}
