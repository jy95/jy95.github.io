import { extractGameCardProps } from "@/domain/games";
import { loadSeries } from "@/app/api/series/data";
import { loadPublishedGames, loadDlcGroups } from "@/lib/gamesData";
import {
    absoluteUrl,
    basePageNodes,
    breadcrumbNode,
    collectionNode,
    defaultLocaleEntityId,
    forcedLocaleCanonical,
    graph,
    localizedCanonical,
} from "@/lib/structuredData";

import type { CardGame } from "@/domain/games";
import type { JsonLdNode } from "@/lib/structuredData";
import type { CompanyType } from "@/app/api/companies/data";
import type { DlcDetail } from "@/domain/dlcs/types";
import type { SeriesDetail } from "@/domain/series/types";
import type { Locale } from "next-intl";

export async function gameJsonLd(args: {
    locale: Locale;
    id: string;
    game: Pick<CardGame, "title" | "imagePath"> &
        Partial<Pick<CardGame, "releaseDate" | "url" | "developers" | "publishers">>;
    category?: "games" | "dlcs";
    source: "published" | "planning" | "backlog";
    title: string;
    description: string;
}) {
    const gameUrl = forcedLocaleCanonical("fr", `/games/detail/${encodeURIComponent(args.id)}`);
    const gameId = `${gameUrl}#video-game`;
    const nodes = basePageNodes({
        locale: args.locale,
        pathname: `/games/detail/${encodeURIComponent(args.id)}`,
        name: args.title,
        description: args.description,
        forceLocalePrefix: true,
    });

    const [series, groups, published] = await Promise.all([
        loadSeries(),
        loadDlcGroups(),
        args.source === "published" ? loadPublishedGames() : Promise.resolve([]),
    ]);

    const matchingSeries = args.source === "published"
        ? series.filter(entry => entry.items.some(item => extractGameCardProps(item).id === args.id))
        : [];
    const parentGroup = args.category === "dlcs"
        ? groups.find(group => group.dlcs.some(item => extractGameCardProps(item).id === args.id))
        : undefined;
    const parentGame = parentGroup
        ? published.find(item => extractGameCardProps(item).id === parentGroup.id)
        : undefined;

    const gameNode: JsonLdNode = {
        "@id": gameId,
        "@type": "VideoGame",
        name: args.game.title,
        url: gameUrl,
        inLanguage: args.locale,
        image: absoluteUrl(args.game.imagePath),
    };
    if (args.game.url) gameNode.sameAs = args.game.url;
    if (args.game.releaseDate) gameNode.datePublished = args.game.releaseDate;
    if (matchingSeries.length) {
        gameNode.isPartOf = matchingSeries.map(entry =>
            ({ "@id": defaultLocaleEntityId(`/games/series/${entry.id}`, "video-game-series") }));
    }
    if (parentGroup) {
        gameNode.isPartOf = {
            "@id": parentGame
                ? `${localizedCanonical("fr", `/fr/games/detail/${encodeURIComponent(extractGameCardProps(parentGame).id)}`)}#video-game`
                : `${localizedCanonical("fr", `/fr/games/dlcs/${encodeURIComponent(parentGroup.id)}`)}#collection`,
        };
    }

    if (args.game.developers?.length) {
        gameNode.developer = args.game.developers.map(company => ({
            "@id": defaultLocaleEntityId(`/companies/${company.id}`, "organization"),
            "@type": "Organization",
            name: company.name,
            url: localizedCanonical("fr", `/companies/${company.id}`),
        }));
    }
    if (args.game.publishers?.length) {
        gameNode.publisher = args.game.publishers.map(company => ({
            "@id": defaultLocaleEntityId(`/companies/${company.id}`, "organization"),
            "@type": "Organization",
            name: company.name,
            url: localizedCanonical("fr", `/companies/${company.id}`),
        }));
    }

    nodes[0].mainEntity = { "@id": gameId };
    nodes.push({
        "@id": `${gameUrl}#breadcrumb`,
        "@type": "BreadcrumbList",
        itemListElement: [
            { "@type": "ListItem", position: 1, name: "GamesPassionFR", item: absoluteUrl("/") },
            { "@type": "ListItem", position: 2, name: args.category === "dlcs" ? "DLC" : "Games", item: localizedCanonical(args.locale, args.category === "dlcs" ? "/games/dlcs" : "/games") },
            { "@type": "ListItem", position: 3, name: args.title, item: forcedLocaleCanonical(args.locale, `/games/detail/${encodeURIComponent(args.id)}`) },
        ],
    }, gameNode);

    return graph(nodes);
}

export function seriesJsonLd(args: {
    locale: Locale;
    detail: SeriesDetail;
    description: string;
}) {
    const stableUrl = localizedCanonical("fr", `/games/series/${args.detail.id}`);
    const seriesId = `${stableUrl}#video-game-series`;
    const page = basePageNodes({
        locale: args.locale,
        pathname: `/games/series/${args.detail.id}`,
        name: args.detail.name,
        description: args.description,
    });
    page[0].mainEntity = { "@id": seriesId };
    page.push(
        breadcrumbNode({
            locale: args.locale,
            items: [
                { name: "GamesPassionFR", pathname: "/" },
                { name: "Series", pathname: "/games/series" },
                { name: args.detail.name, pathname: `/games/series/${args.detail.id}` },
            ],
        }),
        {
            "@id": seriesId,
            "@type": "VideoGameSeries",
            name: args.detail.name,
            url: stableUrl,
            image: absoluteUrl(args.detail.imagePath),
            numberOfItems: args.detail.items.length,
            hasPart: args.detail.items.map(item => ({
                "@id": `${localizedCanonical("fr", `/fr/games/detail/${encodeURIComponent(item.id)}`)}#video-game`,
                "@type": "VideoGame",
                name: item.title,
                url: localizedCanonical("fr", `/fr/games/detail/${encodeURIComponent(item.id)}`),
            })),
        },
    );
    return graph(page);
}

export function companyJsonLd(args: {
    locale: Locale;
    detail: CompanyType;
    description: string;
}) {
    const stableUrl = localizedCanonical("fr", `/companies/${args.detail.id}`);
    const orgId = `${stableUrl}#organization`;
    const games = new Map<string, CardGame>();
    for (const game of [...args.detail.developerGames, ...args.detail.publisherGames]) {
        if (!games.has(game.id)) games.set(game.id, game);
    }
    const nodes = basePageNodes({
        locale: args.locale,
        pathname: `/companies/${args.detail.id}`,
        name: args.detail.name,
        description: args.description,
    });
    nodes[0].mainEntity = { "@id": orgId };
    nodes.push(
        breadcrumbNode({
            locale: args.locale,
            items: [
                { name: "GamesPassionFR", pathname: "/" },
                { name: "Companies", pathname: "/companies" },
                { name: args.detail.name, pathname: `/companies/${args.detail.id}` },
            ],
        }),
        {
            "@id": orgId,
            "@type": "Organization",
            name: args.detail.name,
            url: stableUrl,
            image: absoluteUrl(args.detail.imagePath),
        },
        ...collectionNode({
            locale: args.locale,
            pathname: `/companies/${args.detail.id}`,
            name: args.detail.name,
            description: args.description,
            items: [...games.values()].map(game => ({
                name: game.title,
                id: `${localizedCanonical("fr", `/fr/games/detail/${encodeURIComponent(game.id)}`)}#video-game`,
            })),
        }),
    );
    return graph(nodes);
}

export function dlcJsonLd(args: {
    locale: Locale;
    detail: DlcDetail;
    description: string;
}) {
    const stableUrl = localizedCanonical("fr", `/games/dlcs/${encodeURIComponent(args.detail.id)}`);
    const collectionId = `${stableUrl}#collection`;
    const nodes = basePageNodes({
        locale: args.locale,
        pathname: `/games/dlcs/${encodeURIComponent(args.detail.id)}`,
        name: args.detail.name,
        description: args.description,
    });
    nodes[0].mainEntity = { "@id": collectionId };
    nodes.push(
        breadcrumbNode({
            locale: args.locale,
            items: [
                { name: "GamesPassionFR", pathname: "/" },
                { name: "DLC", pathname: "/games/dlcs" },
                { name: args.detail.name, pathname: `/games/dlcs/${encodeURIComponent(args.detail.id)}` },
            ],
        }),
        {
            "@id": collectionId,
            "@type": "CollectionPage",
            name: args.detail.name,
            url: stableUrl,
            description: args.description,
            mainEntity: { "@id": `${stableUrl}#item-list` },
        },
        {
            "@id": `${stableUrl}#item-list`,
            "@type": "ItemList",
            itemListOrder: "https://schema.org/ItemListUnordered",
            numberOfItems: args.detail.items.length,
            itemListElement: args.detail.items.map((item, index) => ({
                "@type": "ListItem",
                position: index + 1,
                name: item.title,
                item: {
                    "@id": `${localizedCanonical("fr", `/fr/games/detail/${encodeURIComponent(item.id)}`)}#video-game`,
                    "@type": "VideoGame",
                    name: item.title,
                    url: localizedCanonical("fr", `/fr/games/detail/${encodeURIComponent(item.id)}`),
                    isPartOf: { "@id": `${stableUrl}#collection` },
                },
            })),
        },
    );
    return graph(nodes);
}
