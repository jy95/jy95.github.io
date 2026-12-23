import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createTranslator } from 'next-intl';
import enMessages from '../../../../messages/en.json';
import frMessages from '../../../../messages/fr.json';

const resolveGameDetailsFor = vi.hoisted(() => vi.fn());
vi.mock('@/lib/gameDetails', () => ({ resolveGameDetailsFor }));
vi.mock('@/i18n/routing', () => ({ routing: { locales: ['fr', 'en'], defaultLocale: 'fr' } }));
vi.mock('next-intl/server', () => ({
    getTranslations: async ({ locale }: { locale: 'fr' | 'en' }) => createTranslator({
        locale, messages: locale === 'en' ? enMessages : frMessages, namespace: 'detailMetadata.game',
    }),
}));

import { gameDetailMetadata } from './metadata';

const game = { id: 'PL1', title: 'Some Game', imagePath: '/covers/PL1/cover.webp' };
const resources = [
    ['games', { source: 'published', game }, '/games/PL1'],
    ['dlcs', { source: 'published', category: 'dlcs', game }, '/dlcs/PL1'],
    ['planning', { source: 'planning', game }, '/planning/PL1'],
    ['backlog', { source: 'backlog', game }, '/backlog/PL1'],
] as const;

describe('gameDetailMetadata', () => {
    beforeEach(() => resolveGameDetailsFor.mockReset());

    describe.each(['fr', 'en'] as const)('%s descriptions', locale => {
        it.each(resources)('uses the %s resource lookup and description template', async (resource, details) => {
            resolveGameDetailsFor.mockResolvedValue(details);
            const metadata = await gameDetailMetadata(locale, 'PL1', resource);
            expect(resolveGameDetailsFor).toHaveBeenCalledWith(resource, 'PL1');
            expect(metadata.title).toBe('Some Game');
            expect(metadata.openGraph).toMatchObject({
                url: metadata.alternates?.canonical, locale,
                alternateLocale: [locale === 'en' ? 'fr' : 'en'],
            });
            expect(metadata.description).toBe(
                (locale === 'en' ? enMessages : frMessages).detailMetadata.game[details.source].replace('{title}', game.title),
            );
            expect(metadata.openGraph?.images).toEqual([{ url: game.imagePath, alt: game.title }]);
        });
    });

    it.each(resources)('preserves canonical, hreflang and feed URLs for %s', async (resource, details, path) => {
        resolveGameDetailsFor.mockResolvedValue(details);
        const { alternates } = await gameDetailMetadata('en', 'PL1', resource);
        expect(alternates?.canonical).toBe(`/en${path}`);
        expect(alternates?.languages).toEqual({ fr: `/fr${path}`, en: `/en${path}` });
        expect(alternates?.types).toEqual({
            'application/rss+xml': '/rss.xml', 'application/feed+json': '/feed.json',
        });
    });

    it.each(resources)('keeps long dynamic titles for %s', async (resource, details) => {
        const title = 'An Unusually Long Game Name & Its Extended Edition '.repeat(5).trim();
        resolveGameDetailsFor.mockResolvedValue({ ...details, game: { ...game, title } });
        const metadata = await gameDetailMetadata('en', 'PL1', resource);
        expect(metadata.title).toBe(title);
        expect(metadata.description).toContain(title);
        expect(metadata.openGraph).toMatchObject({ title, description: metadata.description, url: metadata.alternates?.canonical });
        expect(metadata.openGraph?.images).toEqual([{ url: game.imagePath, alt: title }]);
        expect(String(metadata.title)).not.toContain('GamesPassionFR');
        expect(metadata).not.toHaveProperty('twitter');
    });

    it('falls back to French for unsupported locales and encodes IDs as one segment', async () => {
        resolveGameDetailsFor.mockResolvedValue({ source: 'published', game });
        const metadata = await gameDetailMetadata('de', 'a/b?#', 'games');
        expect(metadata.alternates?.canonical).toBe('/fr/games/a%2Fb%3F%23');
    });

    it.each([undefined, 'throws'])('noindexes missing or failed lookups (%s)', async mode => {
        if (mode) resolveGameDetailsFor.mockImplementation(() => { throw new Error('boom'); });
        else resolveGameDetailsFor.mockResolvedValue(undefined);
        expect((await gameDetailMetadata('en', 'nope', 'games')).robots).toEqual({ index: false, follow: false });
    });
});
