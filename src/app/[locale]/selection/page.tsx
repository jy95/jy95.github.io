import SelectionPage from '@/features/selection/components/SelectionPage';
import { loadSelectionCatalogue } from '@/features/selection/catalogue';
import { SuspenseBoundary } from '@/components/common/SuspenseBoundary';
import { staticSectionMetadataFor } from '@/i18n/staticSectionMetadataFor';

export const generateMetadata = staticSectionMetadataFor('selection');

export default async function Page() {
    const catalogue = await loadSelectionCatalogue();

    return (
        <SuspenseBoundary>
            <SelectionPage catalogue={catalogue} />
        </SuspenseBoundary>
    );
}
