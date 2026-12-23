import ResourceGameDetailPage from "@/features/games/detail/ResourceGameDetailPage";
import { gameDetailResourceRouteMetadata } from "@/features/games/detail/metadata";
import { gameDetailStaticParamsFor } from "@/lib/gameDetails";
import type { DetailPageProps } from "@/features/catalog/metadata";

export function generateMetadata(props: DetailPageProps) {
    return gameDetailResourceRouteMetadata(props, "dlcs");
}

export function generateStaticParams() {
    return gameDetailStaticParamsFor("dlcs");
}

export default function DlcPage({ params }: DetailPageProps) {
    return <ResourceGameDetailPage params={params} resource="dlcs" />;
}
