import { routing } from "@/i18n/routing";
import { resolveLocale } from "@/i18n/metadata";
import { getSiteUrl } from "@/lib/siteUrl";

import type { Locale } from "next-intl";
import type { ReactNode } from "react";

export type JsonLdNode = {
    "@id"?: string;
    "@type": string | string[];
    [key: string]: unknown;
};

export type JsonLdGraph = {
    "@context": "https://schema.org";
    "@graph": JsonLdNode[];
};

export function absoluteUrl(pathOrUrl: string): string {
    if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
    return new URL(pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`, getSiteUrl()).toString();
}

export function localizedPath(locale: string, pathname: string): string {
    const resolved = resolveLocale(locale);
    if (resolved === routing.defaultLocale) return pathname;
    return `/${resolved}${pathname}`;
}

export function localizedCanonical(locale: string, pathname: string): string {
    return absoluteUrl(localizedPath(locale, pathname));
}

export function forcedLocaleCanonical(locale: string, pathname: string): string {
    const resolved = resolveLocale(locale);
    return absoluteUrl(`/${resolved}${pathname}`);
}

export function stableEntityId(pathname: string, suffix: string): string {
    return `${absoluteUrl(pathname)}#${suffix}`;
}

export function defaultLocaleEntityId(pathname: string, suffix: string): string {
    return `${absoluteUrl(pathname)}#${suffix}`;
}

export function serializeJsonLd(graph: JsonLdGraph): string {
    return JSON.stringify(graph).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}

export function JsonLd({ graph }: { graph: JsonLdGraph }): ReactNode {
    return (
        <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: serializeJsonLd(graph) }}
        />
    );
}

export function graph(nodes: JsonLdNode[]): JsonLdGraph {
    return { "@context": "https://schema.org", "@graph": nodes };
}

export function basePageNodes(args: {
    locale: Locale;
    pathname: string;
    name: string;
    description?: string;
    forceLocalePrefix?: boolean;
}): JsonLdNode[] {
    const url = args.forceLocalePrefix
        ? forcedLocaleCanonical(args.locale, args.pathname)
        : localizedCanonical(args.locale, args.pathname);
    const pageId = `${url}#webpage`;
    const page: JsonLdNode = {
        "@id": pageId,
        "@type": "WebPage",
        name: args.name,
        url,
        inLanguage: args.locale,
        isPartOf: { "@id": `${absoluteUrl("/")}#website` },
    };
    if (args.description) page.description = args.description;
    return [page];
}

export function breadcrumbNode(args: {
    locale: Locale;
    items: { name: string; pathname: string }[];
}): JsonLdNode {
    return {
        "@id": `${localizedCanonical(args.locale, args.items.at(-1)?.pathname ?? "/")}#breadcrumb`,
        "@type": "BreadcrumbList",
        itemListElement: args.items.map((item, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: item.name,
            item: localizedCanonical(args.locale, item.pathname),
        })),
    };
}

export function websiteNodes(): JsonLdNode[] {
    const host = absoluteUrl("/");
    return [
        {
            "@id": `${host}#organization`,
            "@type": "Organization",
            name: "GamesPassionFR",
            url: "https://www.youtube.com/@GPFR1",
            sameAs: [
                "https://www.youtube.com/@GPFR1",
                "https://discord.gg/C2BTSAC",
                "https://bsky.app/profile/gamespassionfr.bsky.social",
                "https://github.com/jy95/jy95.github.io",
            ],
        },
        {
            "@id": `${host}#website`,
            "@type": "WebSite",
            name: "GamesPassionFR",
            url: host,
            inLanguage: ["fr", "en"],
            publisher: { "@id": `${host}#organization` },
        },
    ];
}

export function collectionNode(args: {
    locale: Locale;
    pathname: string;
    name: string;
    description?: string;
    items: { name: string; id: string }[];
}): JsonLdNode[] {
    const pageUrl = localizedCanonical(args.locale, args.pathname);
    const collectionId = `${pageUrl}#collection`;
    const collection: JsonLdNode = {
        "@id": collectionId,
        "@type": "CollectionPage",
        name: args.name,
        url: pageUrl,
        inLanguage: args.locale,
        isPartOf: { "@id": `${absoluteUrl("/")}#website` },
        mainEntity: { "@id": `${pageUrl}#item-list` },
    };
    if (args.description) collection.description = args.description;
    return [
        collection,
        {
            "@id": `${pageUrl}#item-list`,
            "@type": "ItemList",
            itemListOrder: "https://schema.org/ItemListUnordered",
            numberOfItems: args.items.length,
            itemListElement: args.items.map((item, index) => ({
                "@type": "ListItem",
                position: index + 1,
                name: item.name,
                item: { "@id": item.id },
            })),
        },
    ];
}
