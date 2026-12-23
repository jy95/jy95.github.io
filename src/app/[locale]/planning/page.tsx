import { staticSectionMetadata } from '@/i18n/staticSectionMetadata';
import { loadPlanningGames, toPlanningEntry } from '@/lib/gamesData';
import PageClient from './PageClient';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
    return staticSectionMetadata((await params).locale, 'planning');
}

export default async function Page() {
    const planning = (await loadPlanningGames()).map(toPlanningEntry);
    return <PageClient planning={planning} />;
}
