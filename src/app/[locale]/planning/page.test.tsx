import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@/components/common/GameDataGrid', () => ({
    GameDataGrid: (props: { rows: { title: string; status: string }[]; loading: boolean; showRelatedGames?: boolean }) => (
        <div
            data-testid="planning-grid"
            data-row-count={props.rows.length}
            data-loading={String(props.loading)}
            data-related-games={String(props.showRelatedGames)}
        >
            {props.rows[0]?.title}:{props.rows[0]?.status}
        </div>
    ),
}));
vi.mock('@/components/planning/tableColumns', () => ({ default: () => [] }));

import Page from './page';

describe('planning page', () => {
    it('loads planning entries on the server and passes them to the interactive grid', async () => {
        render(await Page());
        const grid = screen.getByTestId('planning-grid');

        expect(Number(grid.getAttribute('data-row-count'))).toBeGreaterThan(0);
        expect(grid).toHaveAttribute('data-loading', 'false');
        expect(grid).toHaveAttribute('data-related-games', 'true');
        expect(grid).toHaveTextContent('Half-Life:RECORDED');
    });
});
