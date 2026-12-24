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

export function ImportSelectionAction({
    document: importedSelection,
    personal: personalSelection,
}: ImportSelectionActionProps) {
    const [importFailed, setImportFailed] = useState(false);
    const t = useTranslations('selection');
    const hasNewEntries = hasNewSelectionIds(importedSelection, personalSelection);

    function handleImport() {
        setImportFailed(!addSelection(importedSelection));
    }

    return (
        <>
            {importFailed && <Alert severity="error">{t('storageUnavailable')}</Alert>}
            {!isSelectionEmpty(importedSelection) && (
                <Button variant="contained" disabled={!hasNewEntries} onClick={handleImport}>
                    {t(hasNewEntries ? 'import' : 'imported')}
                </Button>
            )}
            <Button component={Link} href="/selection">
                {t('openOwn')}
            </Button>
        </>
    );
}
