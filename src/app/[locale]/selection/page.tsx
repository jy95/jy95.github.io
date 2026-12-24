import SelectionPageLoader from '@/features/selection/components/SelectionPageLoader';
import { SuspenseBoundary } from '@/components/common/SuspenseBoundary';
import { staticSectionMetadataFor } from '@/i18n/staticSectionMetadataFor';

export const generateMetadata = staticSectionMetadataFor('selection');

export default function Page() {
    return (
        <SuspenseBoundary>
            <SelectionPageLoader />
        </SuspenseBoundary>
    );
}
