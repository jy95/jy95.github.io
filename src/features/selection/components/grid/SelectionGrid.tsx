import { useMemo, useState } from 'react';

import { useGamesFilters } from '@/features/games/useGamesFilters';
import { browseGames } from '@/lib/browseGames';

import { SelectionResults } from './SelectionResults';
import { SelectionEmptyState } from './SelectionEmptyState';
import { SelectionFilters } from './SelectionFilters';
import { SelectionCards } from './SelectionCards';

// Types
import type { SelectionKind, SelectionEntry, SelectionGameEntry, MissingSelectionEntry } from '@/domain/selection/types';

type SelectionGridProps = {
  entries: SelectionEntry[];
  shared: boolean;
  onDetail: (entry: SelectionEntry) => void;
};

/** Catalogue filters apply to available games; unavailable IDs remain visible until removed. */
export function SelectionGrid({ entries, shared, onDetail }: SelectionGridProps) {
  const { filters, updateFilters } = useGamesFilters();
  const [kind, setKind] = useState<SelectionKind>('all');

  const { availableEntries, missingEntries } = useMemo(() => ({
    availableEntries: entries.filter((entry): entry is SelectionGameEntry => entry.source !== 'missing'),
    missingEntries: entries.filter((entry): entry is MissingSelectionEntry => entry.source === 'missing'),
  }), [entries]);

  const browsable = useMemo(
    () => availableEntries.map(entry => ({ ...entry.game, entry })),
    [availableEntries]
  );

  const shown = useMemo(() => {
    const scoped = kind === 'all' ? browsable : browsable.filter(item => item.entry.category === kind);
    return browseGames(scoped, filters).map(item => item.entry);
  }, [browsable, kind, filters]);

  if (entries.length === 0) {
    return <SelectionEmptyState shared={shared} />;
  }

  return (
    <>
      <SelectionFilters
        kind={kind}
        onKindChange={setKind}
        filters={filters}
        onFiltersChange={updateFilters}
      />
      {missingEntries.length > 0 && (
        <SelectionCards entries={missingEntries} selectable={!shared} onDetail={onDetail} />
      )}
      {availableEntries.length > 0 && (
        <SelectionResults entries={shown} shared={shared} onDetail={onDetail} />
      )}
    </>
  );
}
