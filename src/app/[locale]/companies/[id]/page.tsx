import { loadCompanies, toCompanySummary } from '@/app/api/companies/data';
import { createEntityRoute } from '@/features/catalog/metadata';

const route = createEntityRoute('company', {
    load: loadCompanies,
    summarize: entry => toCompanySummary(entry, 'all'),
    count: summary => summary.gamesCount,
});

export const generateStaticParams = route.generateStaticParams;
export const generateMetadata = route.generateMetadata;
export { default } from './PageClient';
