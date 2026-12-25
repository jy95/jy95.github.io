"use client";

import { use } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { notFound } from "next/navigation";
import { useRouter } from "@/i18n/routing";
import type { Href } from "@/i18n/routing";
import { QueryBoundary } from "@/components/common/QueryBoundary";
import { detailSections, type GameDetailsResource } from "@/domain/games/details";
import GameDetailContent from "@/features/games/detail/GameDetailContent";
import GameToolbar from "@/features/games/detail/GameToolbar";
import { useGameDetails } from "@/features/games/detail/useGameDetails";

const fallbackPaths: readonly { resource: GameDetailsResource; href: Href }[] = [
    { resource: "games", href: "/games" },
    { resource: "dlcs", href: "/dlcs" },
    { resource: "planning", href: "/planning" },
    { resource: "backlog", href: "/backlog" },
];

type Props = {
    params: Promise<{ id: string }>;
    resource: GameDetailsResource;
};

export default function ResourceGameDetailPage({ params, resource }: Props) {
    const { id } = use(params);
    const { data, error, isLoading, isMissing, refetch } = useGameDetails(id, resource);
    const router = useRouter();

    if (isMissing) return notFound();

    function goBack() {
        if (window.history.length > 1) {
            router.back();
            return;
        }

        const fallbackHref = fallbackPaths.find(route => route.resource === resource)?.href;

        if (fallbackHref) router.replace(fallbackHref);
    }

    return (
        <QueryBoundary error={error} isLoading={isLoading} data={data} onRetry={refetch} loadingFallback={<CircularProgress />}>
            {(details) => {
                const { game, source } = details;
                return <>
                    <GameToolbar category={source === "published" ? details.category ?? "games" : source} game={game} onClose={goBack} presentation="page" isPublished={source === "published"} />
                    <GameDetailContent game={game} {...detailSections(source)} />
                </>;
            }}
        </QueryBoundary>
    );
}
