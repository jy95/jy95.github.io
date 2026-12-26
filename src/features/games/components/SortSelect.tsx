import { useTranslations } from 'next-intl';

import SortControl from '@/components/common/SortControl';
import { GAME_SORT_OPTIONS } from '@/types/gamesFilters';
import type { SortDirection } from '@/components/common/SortControl';
import type { GameSort } from '@/types/gamesFilters';

type SortField = GameSort extends `${infer Field}_${'asc' | 'desc'}` ? Field : never;

type Props = { value?: GameSort; onChange: (sort: GameSort | undefined) => void };

export default function SortSelect({ value, onChange }: Props) {
    const t = useTranslations('gamesLibrary');
    const commonSort = useTranslations('common.sort');
    const field = value?.split('_')[0] ?? '';
    const direction = value?.endsWith('_desc') ? 'desc' : 'asc';
    const changeSort = (nextField: string, nextDirection: SortDirection) => {
        onChange(GAME_SORT_OPTIONS.find(option => option === `${nextField}_${nextDirection}`));
    };

    return (
        <SortControl field={field} direction={direction} label={t('sortForm.firstSort')}
            options={[
                { value: '', label: commonSort('fields.default') },
                { value: 'title', label: commonSort('fields.name') },
                { value: 'releaseDate', label: commonSort('fields.releaseDate') },
                { value: 'duration', label: commonSort('fields.duration') },
            ]}
            directionLabels={{ asc: commonSort('direction.asc'), desc: commonSort('direction.desc') }}
            directionDisabled={!value}
            onFieldChange={field => { changeSort(field, direction); }}
            onDirectionChange={direction => { changeSort(field, direction); }} />
    );
}
