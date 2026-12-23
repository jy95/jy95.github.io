import ResourceGameDetailPage from "@/features/games/detail/ResourceGameDetailPage";
import { gameDetailResourceRouteMetadata } from "@/features/games/detail/metadata";
import { gameDetailStaticParamsFor } from "@/lib/gameDetails";
import type { DetailPageProps } from "@/features/catalog/metadata";

export function generateMetadata(props: DetailPageProps) {
    return gameDetailResourceRouteMetadata(props, "games");
}

export function generateStaticParams() {
    return gameDetailStaticParamsFor("games");
}

export default function GamePage({ params }: DetailPageProps) {
    return <ResourceGameDetailPage params={params} resource="games" />;
}
