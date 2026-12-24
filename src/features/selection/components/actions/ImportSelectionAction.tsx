'use client';

import { useState } from 'react';
import Alert from '@mui/material/Alert';
import { useTranslations } from 'next-intl';
import Button from '@mui/material/Button';
import { Link } from '@/i18n/routing';

import { hasNewSelectionIds, isSelectionEmpty } from '@/domain/selection/operations';
import { addSelection } from '@/features/selection/storage/store';
import type { SelectionDocument } from '@/domain/selection/types';

type ImportSelectionActionProps = {
    document: SelectionDocument;
    personal: SelectionDocument;
};

export function ImportSelectionAction({ document, personal }: ImportSelectionActionProps) {
    const [importFailed, setImportFailed] = useState(false);
    const translate = useTranslations('selection');
    const hasNewEntries = hasNewSelectionIds(document, personal);

    function handleImport() {
        setImportFailed(!addSelection(document));
    }

    return (
        <>
            {importFailed && <Alert severity="error">{translate('storageUnavailable')}</Alert>}
            {!isSelectionEmpty(document) && (
                <Button variant="contained" disabled={!hasNewEntries} onClick={handleImport}>
                    {translate(hasNewEntries ? 'import' : 'imported')}
                </Button>
            )}
            <Button component={Link} href="/selection">
                {translate('openOwn')}
            </Button>
        </>
    );
}
