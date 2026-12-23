import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createTranslator } from 'next-intl';

import enMessages from '../../../../messages/en.json';
import frMessages from '../../../../messages/fr.json';

const resolveGameDetails = vi.hoisted(() => vi.fn());
vi.mock('@/lib/gameDetails', () => ({ resolveGameDetails, resolveGameDetailsFor: vi.fn() }));
vi.mock('@/i18n/routing', () => ({ routing: { locales: ['fr', 'en'], defaultLocale: 'fr' } }));
vi.mock('next-intl/server', () => ({
    getTranslations: async ({ locale }: { locale: 'fr' | 'en' }) => createTranslator({
        locale, messages: locale === 'en' ? enMessages : frMessages, namespace: 'detailMetadata.game',
    }),
}));

import { gameDetailMetadata } from './metadata';

const game = { id: 'PL1', title: 'Some Game', imagePath: '/covers/PL1/cover.webp' };

describe('gameDetailMetadata', () => {
    beforeEach(() => {
        resolveGameDetails.mockReset();
    });

    describe.each(['fr', 'en'] as const)('%s descriptions', locale => {
        it.each(['published', 'planning', 'backlog'] as const)('uses the %s description template', async (source) => {
            resolveGameDetails.mockResolvedValue({ source, game });
            const metadata = await gameDetailMetadata(locale, 'PL1');
            expect(metadata.title).toBe('Some Game');
            expect(metadata.openGraph).toMatchObject({ url: metadata.alternates?.canonical, locale, alternateLocale: [locale === 'en' ? 'fr' : 'en'] });
            expect(metadata.description).toBe((locale === 'en' ? enMessages : frMessages).detailMetadata.game[source].replace('{title}', game.title));
            expect(metadata.openGraph?.images).toEqual([{ url: '/covers/PL1/cover.webp', alt: 'Some Game' }]);
        });
    });

    it.each(['fr', 'en'])('preserves feed links alongside canonical and hreflang URLs (%s)', async (locale) => {
        resolveGameDetails.mockResolvedValue({ source: 'published', game });
        const { alternates } = await gameDetailMetadata(locale, 'PL1');
        expect(alternates?.canonical).toBe(`/${locale}/games/PL1`);
        expect(alternates?.languages).toEqual({ fr: '/fr/games/PL1', en: '/en/games/PL1' });
        expect(alternates?.types).toEqual({
            'application/rss+xml': '/rss.xml',
            'application/feed+json': '/feed.json',
        });
    });

    it.each([
        ['published', '/games/PL1'],
        ['dlc', '/games/dlcs/item/PL1'],
        ['planning', '/planning/PL1'],
        ['backlog', '/backlog/PL1'],
    ] as const)('canonicalizes legacy %s details to their resource URL', async (kind, path) => {
        resolveGameDetails.mockResolvedValue(kind === 'dlc'
            ? { source: 'published', category: 'dlcs', game }
            : { source: kind === 'published' ? 'published' : kind, game });
        const metadata = await gameDetailMetadata('en', 'PL1');
        expect(metadata.alternates?.canonical).toBe(`/en${path}`);
    });

    it.each(['fr', 'en'] as const)('preserves long dynamic game names (%s)', async locale => {
        const title = 'An Unusually Long Game Name & Its Extended Edition '.repeat(5).trim();
        resolveGameDetails.mockResolvedValue({ source: 'published', game: { ...game, title } });
        const metadata = await gameDetailMetadata(locale, 'PL1');
        expect(metadata.title).toBe(title);
        expect(metadata.description).toContain(title);
        expect(metadata.openGraph).toMatchObject({ title, description: metadata.description, url: metadata.alternates?.canonical });
        expect(metadata.openGraph?.images).toEqual([{ url: game.imagePath, alt: title }]);
        expect(String(metadata.title)).not.toContain('GamesPassionFR');
        expect(metadata).not.toHaveProperty('twitter');
    });
    it('uses French descriptions', async () => {
        resolveGameDetails.mockResolvedValue({ source: 'published', game });
        const metadata = await gameDetailMetadata('fr', 'PL1');
        expect(metadata.description).toBe(frMessages.detailMetadata.game.published.replace('{title}', game.title));
    });

    it('falls back to French for an unsupported locale and encodes identifiers', async () => {
        resolveGameDetails.mockResolvedValue({ source: 'published', game });
        const metadata = await gameDetailMetadata('de', 'a/b');
        expect(metadata.alternates?.canonical).toBe('/fr/games/a%2Fb');
    });

    it.each([undefined, 'throws'])('noindexes unknown or failing lookups (%s)', async (mode) => {
        if (mode) resolveGameDetails.mockRejectedValue(new Error('boom'));
        else resolveGameDetails.mockResolvedValue(undefined);
        expect((await gameDetailMetadata('en', 'nope')).robots).toEqual({ index: false, follow: false });
    });
});
