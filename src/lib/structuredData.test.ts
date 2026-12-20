import { describe, expect, it, vi } from 'vitest';

vi.mock('@/i18n/routing', () => ({
    routing: { locales: ['fr', 'en'], defaultLocale: 'fr' },
}));
vi.mock('@/i18n/metadata', () => ({
    resolveLocale: (raw: string) => raw === 'en' ? 'en' : 'fr',
}));

import {
    collectionNode,
    graph,
    serializeJsonLd,
    websiteNodes,
} from '@/lib/structuredData';
import { gameJsonLd } from '@/lib/structuredDataEntities';

describe('structured data', () => {
    it('serializes valid JSON-LD and escapes raw HTML characters', () => {
        const serialized = serializeJsonLd(graph([
            { '@id': 'https://example.com/#test', '@type': 'WebPage', name: '<Game & DLC>' },
        ]));
        expect(JSON.parse(serialized)).toMatchObject({
            '@context': 'https://schema.org',
            '@graph': [{ '@type': 'WebPage', name: '<Game & DLC>' }],
        });
        expect(serialized).not.toContain('<');
        expect(serialized).not.toContain('&');
    });

    it('creates stable website and organization identities', () => {
        const nodes = websiteNodes();
        expect(nodes.map(node => node['@type'])).toEqual(['Organization', 'WebSite']);
        expect(nodes[0]['@id']).toMatch(/#organization$/);
        expect(nodes[1]['publisher']).toEqual({ '@id': nodes[0]['@id'] });
    });

    it('creates collection item references without repeating full entities', () => {
        const nodes = collectionNode({
            locale: 'en',
            pathname: '/games',
            name: 'Games',
            items: [{ name: 'Example', id: 'https://example.com/game#video-game' }],
        });
        expect(nodes.map(node => node['@type'])).toEqual(['CollectionPage', 'ItemList']);
        expect(nodes[1]['numberOfItems']).toBe(1);
        expect(nodes[1]['itemListElement']).toEqual([
            {
                '@type': 'ListItem',
                position: 1,
                name: 'Example',
                item: { '@id': 'https://example.com/game#video-game' },
            },
        ]);
    });

    it('uses VideoGame, developer/publisher references and a stable game id', async () => {
        const result = await gameJsonLd({
            locale: 'en',
            id: 'example',
            source: 'published',
            category: 'games',
            title: 'Example',
            description: 'Example game',
            game: {
                title: 'Example',
                imagePath: '/covers/example/cover.webp',
                releaseDate: '2020-01-02',
                url: 'https://www.youtube.com/playlist?list=example',
                developers: [{ id: 1, name: 'Developer' }],
                publishers: [{ id: 2, name: 'Publisher' }],
            },
        });
        const game = result['@graph'].find(node => node['@type'] === 'VideoGame');
        expect(game).toMatchObject({
            name: 'Example',
            datePublished: '2020-01-02',
            sameAs: 'https://www.youtube.com/playlist?list=example',
            developer: [{ '@id': expect.stringMatching(/#organization$/), name: 'Developer' }],
            publisher: [{ '@id': expect.stringMatching(/#organization$/), name: 'Publisher' }],
        });
        expect(game?.['@id']).toMatch(/\/fr\/games\/detail\/example#video-game$/);
    });
});
