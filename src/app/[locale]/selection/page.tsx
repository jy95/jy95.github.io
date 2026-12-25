import SelectionPage from '@/features/selection/components/SelectionPage';
import { SuspenseBoundary } from '@/components/common/SuspenseBoundary';
import { staticSectionMetadataFor } from '@/i18n/staticSectionMetadataFor';

export const generateMetadata = staticSectionMetadataFor('selection');

export default function Page() {
    return (
        <SuspenseBoundary>
            <SelectionPage />
        </SuspenseBoundary>
    );
}
