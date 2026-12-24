import { loadDlcGroups, toDlcSummary } from '@/app/api/dlcs/data';
import { createEntityRoute } from '@/features/catalog/metadata';

const route = createEntityRoute('dlc', {
    load: loadDlcGroups,
    summarize: toDlcSummary,
    count: summary => summary.dlcsCount,
});

export const generateStaticParams = route.generateStaticParams;
export const generateMetadata = route.generateMetadata;
export { default } from './PageClient';
