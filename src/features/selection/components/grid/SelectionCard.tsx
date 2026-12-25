import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useTranslations } from 'next-intl';

import BaseCard from '@/features/games/components/BaseCard';
import CardEntry from '@/features/games/components/CardEntry';
import GameCardOverlay from '@/features/games/components/GameCardOverlay';
import SelectionButton from '@/features/selection/components/SelectionButton';
import { SelectionKindBadge } from '../SelectionKindBadge';
import type { SelectionEntry } from '@/domain/selection/types';

type SelectionCardProps = {
  entry: SelectionEntry;
  selectable?: boolean;
  onDetail: (entry: SelectionEntry) => void;
};

export function SelectionCard({ entry, onDetail, selectable = true }: SelectionCardProps) {
  const t = useTranslations('selection');
  const badge = <SelectionKindBadge category={entry.category} />;

  if (entry.source === 'missing') {
    return (
      <Card variant="outlined" sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
        <CardContent sx={{ flexGrow: 1 }}>
          <Stack spacing={1}>
            {badge}
            <Typography variant="subtitle1">{t('unavailable.title')}</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
              {entry.selectionId}
            </Typography>
          </Stack>
        </CardContent>
        <Stack direction="row" justifyContent="flex-end" sx={{ p: 1, pt: 0 }}>
          {selectable && (
            <SelectionButton
              id={entry.selectionId}
              category={entry.category}
              title={useTranslations('selection')('unavailable.title')}
            />
          )}
        </Stack>
      </Card>
    );
  }

  if (entry.source === 'published') {
    return <CardEntry selectable={selectable} category={entry.category} game={entry.game} badge={badge} />;
  }

  return (
    <BaseCard
      item={entry.game}
      badgesSlot={() => badge}
      onClick={() => onDetail(entry)}
      overlayPersistent
      overlaySlot={game => <GameCardOverlay game={game} />}
      actionsSlot={game => selectable && (
        <SelectionButton id={game.id} category={entry.category} title={game.title} />
      )}
    />
  );
}
