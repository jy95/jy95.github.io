import { createGameDetailRoute } from '@/features/games/detail/route';

const route = createGameDetailRoute('games');

export const generateMetadata = route.generateMetadata;
export const generateStaticParams = route.generateStaticParams;
export default route.Page;
