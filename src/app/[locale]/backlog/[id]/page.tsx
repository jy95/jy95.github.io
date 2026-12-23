import ResourceGameDetailPage from "@/features/games/detail/ResourceGameDetailPage";
import { gameDetailResourceRouteMetadata } from "@/features/games/detail/metadata";
import { gameDetailStaticParamsFor } from "@/lib/gameDetails";
import type { DetailPageProps } from "@/features/catalog/metadata";

export function generateMetadata(props: DetailPageProps) {
    return gameDetailResourceRouteMetadata(props, "backlog");
}

export function generateStaticParams() {
    return gameDetailStaticParamsFor("backlog");
}

export default function BacklogGamePage({ params }: DetailPageProps) {
    return <ResourceGameDetailPage params={params} resource="backlog" />;
}
