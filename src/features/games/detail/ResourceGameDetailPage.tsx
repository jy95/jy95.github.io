"use client";

import { use } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { notFound } from "next/navigation";
import { useRouter } from "@/i18n/routing";
import { QueryBoundary } from "@/components/common/QueryBoundary";
import { detailSections, type GameDetailsResource } from "@/domain/games/details";
import GameDetailContent from "@/features/games/detail/GameDetailContent";
import GameToolbar from "@/features/games/detail/GameToolbar";
import { useGameDetails } from "@/features/games/detail/useGameDetails";

const fallbackPaths: Record<GameDetailsResource, string> = {
    games: "/games",
    dlcs: "/dlcs",
    planning: "/planning",
    backlog: "/backlog",
};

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

        router.replace(fallbackPaths[resource]);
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
