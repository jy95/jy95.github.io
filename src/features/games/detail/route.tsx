import ResourceGameDetailPage from '@/features/games/detail/ResourceGameDetailPage';
import { gameDetailResourceRouteMetadata } from '@/features/games/detail/metadata';
import { gameDetailStaticParamsFor } from '@/lib/gameDetails';

import type { GameDetailsResource } from '@/domain/games/details';
import type { DetailPageProps } from '@/features/catalog/metadata';

export function createGameDetailRoute(resource: GameDetailsResource) {
    return {
        generateMetadata: (props: DetailPageProps) => gameDetailResourceRouteMetadata(props, resource),
        generateStaticParams: () => gameDetailStaticParamsFor(resource),
        Page: function GameDetailRoutePage({ params }: DetailPageProps) {
            return <ResourceGameDetailPage params={params} resource={resource} />;
        },
    };
}
