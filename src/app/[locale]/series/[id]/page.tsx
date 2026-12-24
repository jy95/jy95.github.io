import { loadSeries, toSeriesSummary } from '@/app/api/series/data';
import { createEntityRoute } from '@/features/catalog/metadata';

const route = createEntityRoute('series', {
    load: loadSeries,
    summarize: toSeriesSummary,
    count: summary => summary.gamesCount,
});

export const generateStaticParams = route.generateStaticParams;
export const generateMetadata = route.generateMetadata;
export { default } from './PageClient';
