import { describe, it, expect, vi } from 'vitest';
import type { SelectionDocument, SelectionEntry } from '@/domain/selection/types';

const document: SelectionDocument = { games: [], backlog: ['42'], dlcs: [], planning: [] };
const entries: SelectionEntry[] = [{
    selectionId: '42',
    category: 'backlog',
    source: 'backlog',
    game: { id: '42', title: 'Waiting', imagePath: '/cover.webp' },
}];

vi.mock('@/features/selection/catalogue', () => ({
    loadSelectionEntries: vi.fn(),
}));

import { loadSelectionEntries } from '@/features/selection/catalogue';
import { POST } from './route';

afterEach(() => vi.resetAllMocks());

const request = (body: string) => new Request('http://localhost/api/selection', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
});

describe('POST /api/selection', () => {
    it('returns only the requested entries', async () => {
        vi.mocked(loadSelectionEntries).mockResolvedValue(entries);

        const response = await POST(request(JSON.stringify(document)));

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual(entries);
        expect(loadSelectionEntries).toHaveBeenCalledExactlyOnceWith(document);
        expect(response.headers.get('Cache-Control')).toBeNull();
    });

    it.each(['{', JSON.stringify({}), JSON.stringify({ ...document, games: [42] })])('rejects invalid selection documents: %s', async body => {
        const response = await POST(request(body));

        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({ error: 'Invalid selection document' });
        expect(loadSelectionEntries).not.toHaveBeenCalled();
    });

    it('rejects selections with too many identifiers before loading source data', async () => {
        const oversizedDocument = {
            ...document,
            games: Array.from({ length: 50_001 }, (_, index) => String(index)),
        };

        const response = await POST(request(JSON.stringify(oversizedDocument)));

        expect(response.status).toBe(413);
        expect(await response.json()).toEqual({
            error: 'Selection document exceeds the allowed limits',
        });
        expect(loadSelectionEntries).not.toHaveBeenCalled();
    });

    it('rejects identifiers that exceed the maximum supported length', async () => {
        const oversizedDocument = {
            ...document,
            games: ['x'.repeat(257)],
        };

        const response = await POST(request(JSON.stringify(oversizedDocument)));

        expect(response.status).toBe(413);
        expect(await response.json()).toEqual({
            error: 'Selection document exceeds the allowed limits',
        });
        expect(loadSelectionEntries).not.toHaveBeenCalled();
    });

    it('rejects request bodies larger than the configured byte limit', async () => {
        const oversizedDocument = {
            ...document,
            games: ['x'.repeat(2 * 1024 * 1024)],
        };

        const response = await POST(request(JSON.stringify(oversizedDocument)));

        expect(response.status).toBe(413);
        expect(await response.json()).toEqual({
            error: 'Selection document exceeds the allowed limits',
        });
        expect(loadSelectionEntries).not.toHaveBeenCalled();
    });

    it('propagates data-loading failures', async () => {
        vi.mocked(loadSelectionEntries).mockRejectedValue(new Error('catalogue failed'));
        await expect(POST(request(JSON.stringify(document)))).rejects.toThrow('catalogue failed');
    });
});
