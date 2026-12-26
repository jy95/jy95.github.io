import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('next-intl', async () => {
    const { echoTranslations } = await import('@/test/mocks/nextIntl');
    return echoTranslations();
});

import DistributionBar from './DistributionBar';

const categoryColors = {
    tier_good: '#6BCB77',
    tier_bad: '#9D4EDD',
};

const categories = ['tier_masterpiece', 'tier_good', 'tier_bad'] as const;

describe('DistributionBar', () => {
    it('renders nothing when there are no categories at all', () => {
        const { container } = render(<DistributionBar data={{}} categories={[...categories]} categoryColors={categoryColors} />);
        expect(container).toBeEmptyDOMElement();
    });

    it('renders nothing when every category is present but empty', () => {
        const { container } = render(
            <DistributionBar data={{ tier_good: [], tier_bad: [] }} categories={[...categories]} categoryColors={categoryColors} />
        );
        expect(container).toBeEmptyDOMElement();
    });

    it('renders the bar once at least one category has a game', () => {
        const { container } = render(
            <DistributionBar<{ id: string }> data={{ tier_good: [{ id: '1' }], tier_bad: [] }} categories={[...categories]} categoryColors={categoryColors} />
        );
        expect(container).not.toBeEmptyDOMElement();
    });

    it('sums games across every category (not just the largest) for the header total', () => {
        render(
            <DistributionBar<{ id: string }>
                data={{ tier_good: [{ id: '1' }, { id: '2' }], tier_bad: [{ id: '3' }] }}
                categories={[...categories]}
                categoryColors={categoryColors}
            />
        );
        expect(screen.getByText(/stats\\.tierStats\\.total_games:\\{\"count\":3\\}/)).toBeInTheDocument();
    });

    it('gives each populated segment a width proportional to its share of the total', () => {
        render(
            <DistributionBar<{ id: string }>
                data={{ tier_good: [{ id: '1' }, { id: '2' }, { id: '3' }], tier_bad: [{ id: '4' }] }}
                categories={[...categories]}
                categoryColors={categoryColors}
            />
        );
        expect(screen.getByTestId('distribution-segment-tier_good')).toHaveStyle({ width: '75%' });
        expect(screen.getByTestId('distribution-segment-tier_bad')).toHaveStyle({ width: '25%' });
    });

    it('gives an empty category a 0% width segment rather than omitting it', () => {
        render(
            <DistributionBar<{ id: string }>
                data={{ tier_good: [{ id: '1' }], tier_bad: [] }}
                categories={[...categories]}
                categoryColors={categoryColors}
            />
        );
        expect(screen.getByTestId('distribution-segment-tier_good')).toHaveStyle({ width: '100%' });
        expect(screen.getByTestId('distribution-segment-tier_bad')).toHaveStyle({ width: '0%' });
    });
});
