import { createGameDetailRoute } from '@/features/games/detail/route';

const route = createGameDetailRoute('dlcs');

export const generateMetadata = route.generateMetadata;
export const generateStaticParams = route.generateStaticParams;
export default route.Page;
