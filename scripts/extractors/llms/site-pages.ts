import { getPathname, routing } from "@/i18n/routing";
import { renderSection, renderBulletList } from "./markdown";

const PAGE_PURPOSES: Readonly<Record<string, string>> = {
    "/": "Browse the catalog homepage and featured gaming content.",
    "/games": "Browse all published games and walkthroughs.",
    "/selection": "Keep a personal selection of games, DLCs, planned games and backlog items in the browser, and share it through a link.",
    "/games/series": "Browse published games grouped by series.",
    "/games/dlcs": "Browse published downloadable-content walkthroughs.",
    "/games/random": "Open a randomly selected published game.",
    "/planning": "See games planned for future publication.",
    "/backlog": "Browse games being considered for future walkthroughs.",
    "/tests": "Browse game tests and reviews.",
    "/companies": "Browse video game developers and publishers featured in the catalog",
    "/stats": "View statistics about the published catalog.",
    "/tier": "Choose a GamesPassionFR tier-list collection.",
    "/tier/games": "View the ranking of published games.",
    "/tier/backlog": "View the ranking of backlog candidates.",
    "/tier/tests": "View the ranking of tested games.",
    "/links": "Find GamesPassionFR's external and social links.",
    "/video/:id": "Watch the YouTube video identified by id.",
    "/playlist/:id": "Watch the YouTube walkthrough playlist identified by id.",
    "/companies/:id": "View details & games associated with a specific company",
    "/games/:id": "View details about a published game.",
    "/dlcs/:id": "View details about an individual DLC walkthrough.",
    "/planning/:id": "View details about a planned game.",
    "/backlog/:id": "View details about a backlog candidate.",
    "/games/series/:id": "View games associated with a specific series.",
    "/games/dlcs/:id": "View downloadable-content walkthroughs associated with a specific parent game."
};

export function buildStaticPaths(): string[] {
    return Object.keys(routing.pathnames).map((pathname) => getPathname({
        locale: routing.defaultLocale,
        href: pathname as Parameters<typeof getPathname>[0]["href"],
    }).replace("[id]", ":id"));
}

export const renderSitePages = (paths: readonly string[]): string =>
    renderSection("Site pages", renderBulletList(paths.map((path) => `${path}: ${PAGE_PURPOSES[path]}`)));
