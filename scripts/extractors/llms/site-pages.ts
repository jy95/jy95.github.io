import type { routing } from "@/i18n/routing";
import { renderBulletList, renderSection } from "./markdown";

type RoutePath = keyof typeof routing.pathnames;

type ColonizeDynamicSegments<Path extends string> =
    Path extends `${infer Prefix}[${infer Parameter}]${infer Suffix}`
        ? `${Prefix}:${Parameter}${ColonizeDynamicSegments<Suffix>}`
        : Path;

type SitePath = ColonizeDynamicSegments<RoutePath>;

const PAGE_PURPOSES = {
    "/": "Browse the catalog homepage and featured gaming content.",
    "/games": "Browse all published games and walkthroughs.",
    "/selection": "Keep a personal selection of games, DLCs, planned games and backlog items in the browser, and share it through a link.",
    "/series": "Browse published games grouped by series.",
    "/dlcs": "Browse published downloadable-content walkthroughs.",
    "/games/random": "Open a randomly selected published game.",
    "/games/:id": "View details about a published game.",
    "/games/:id/dlcs": "View downloadable-content walkthroughs associated with a specific parent game.",
    "/dlcs/:id": "View details about an individual DLC walkthrough.",
    "/companies": "Browse video game developers and publishers featured in the catalog.",
    "/backlog/:id": "View details about a backlog candidate.",
    "/planning": "See games planned for future publication.",
    "/planning/:id": "View details about a planned game.",
    "/backlog": "Browse games being considered for future walkthroughs.",
    "/tests": "Browse game tests and reviews.",
    "/stats": "View statistics about the published catalog.",
    "/links": "Find GamesPassionFR's external and social links.",
    "/tier": "Choose a GamesPassionFR tier-list collection.",
    "/tier/games": "View the ranking of published games.",
    "/tier/backlog": "View the ranking of backlog candidates.",
    "/tier/tests": "View the ranking of tested games.",
    "/playlist/:id": "Watch the YouTube walkthrough playlist identified by id.",
    "/video/:id": "Watch the YouTube video identified by id.",
    "/companies/:id": "View details and games associated with a specific company.",
    "/series/:id": "View games associated with a specific series.",
} satisfies Record<SitePath, string>;

export const renderSitePages = (): string =>
    renderSection(
        "Site pages",
        renderBulletList(
            Object.entries(PAGE_PURPOSES).map(([path, purpose]) => `${path}: ${purpose}`),
        ),
    );
