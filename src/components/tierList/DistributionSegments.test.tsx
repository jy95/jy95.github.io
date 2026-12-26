import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('next-intl', async () => {
    const { echoTranslations } = await import('@/test/mocks/nextIntl');
    return echoTranslations();
});

import DistributionSegments from './DistributionSegments';

const categoryColors = {
    tier_good: '#6BCB77',
    tier_bad: '#9D4EDD',
    tier_average: '#FFD93D',
};

const categories = ['tier_masterpiece', 'tier_excellent', 'tier_good', 'tier_average', 'tier_poor', 'tier_bad', 'tier_not_evaluated'] as const;

describe('DistributionSegments', () => {
    it('renders one segment per category key in data', () => {
        render(
            <DistributionSegments
                data={{ tier_good: [{ id: '1' }], tier_bad: [{ id: '2' }] }}
                categories={[...categories]}
                categoryColors={categoryColors}
                totalGames={2}
            />
        );
        expect(screen.getByTestId('distribution-segment-tier_good')).toBeInTheDocument();
        expect(screen.getByTestId('distribution-segment-tier_bad')).toBeInTheDocument();
    });

    it('renders segments in the supplied category order, regardless of data key order', () => {
        const { container } = render(
            <DistributionSegments
                data={{ tier_good: [{ id: '1' }], tier_masterpiece: [{ id: '2' }], tier_average: [{ id: '3' }] }}
                categories={[...categories]}
                categoryColors={categoryColors}
                totalGames={3}
            />
        );

        expect(
            Array.from(container.querySelectorAll('[data-testid^="distribution-segment-"]'))
                .map(segment => segment.getAttribute('data-testid'))
        ).toEqual([
            'distribution-segment-tier_masterpiece',
            'distribution-segment-tier_good',
            'distribution-segment-tier_average',
        ]);
    });

    it('computes each segment width as its share of totalGames', () => {
        render(
            <DistributionSegments
                data={{ tier_good: [{ id: '1' }, { id: '2' }], tier_average: [{ id: '3' }] }}
                categories={[...categories]}
                categoryColors={categoryColors}
                totalGames={4}
            />
        );
        expect(screen.getByTestId('distribution-segment-tier_good')).toHaveStyle({ width: '50%' });
        expect(screen.getByTestId('distribution-segment-tier_average')).toHaveStyle({ width: '25%' });
    });

    it('renders no segments when data has no categories', () => {
        const { container } = render(
            <DistributionSegments data={{}} categories={[...categories]} categoryColors={categoryColors} totalGames={0} />
        );
        expect(container.querySelectorAll('[data-testid^="distribution-segment-"]')).toHaveLength(0);
    });

    it('renders a segment even for a category with zero games (0% width)', () => {
        render(
            <DistributionSegments
                data={{ tier_good: [{ id: '1' }], tier_bad: [] }}
                categories={[...categories]}
                categoryColors={categoryColors}
                totalGames={1}
            />
        );
        expect(screen.getByTestId('distribution-segment-tier_bad')).toHaveStyle({ width: '0%' });
    });
});
