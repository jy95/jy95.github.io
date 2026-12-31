import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const { readdirMock, mkdirMock, renameMock, unlinkMock } = vi.hoisted(() => ({
    readdirMock: vi.fn(),
    mkdirMock: vi.fn(),
    renameMock: vi.fn(),
    unlinkMock: vi.fn(),
}));

vi.mock('node:fs/promises', () => ({
    readdir: readdirMock,
    mkdir: mkdirMock,
    rename: renameMock,
    unlink: unlinkMock,
}));

const { imageSearchMock, closeBrowserMock } = vi.hoisted(() => ({
    imageSearchMock: vi.fn(),
    closeBrowserMock: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('imgsearch-api', () => ({ imageSearch: imageSearchMock, closeBrowser: closeBrowserMock }));

const { downloadImageBufferMock } = vi.hoisted(() => ({ downloadImageBufferMock: vi.fn() }));
vi.mock('./imageDownload', () => ({ downloadImageBuffer: downloadImageBufferMock }));

const { convertBufferToWebpMock } = vi.hoisted(() => ({ convertBufferToWebpMock: vi.fn() }));
vi.mock('./imageConvert', () => ({ convertBufferToWebp: convertBufferToWebpMock }));

const { syncCoversBySearch } = await import('./coverSearchRunner');

const baseOptions = { outputRoot: '/pub/backlogcovers', delayRangeMs: [0, 0] as [number, number] };

/**
 * Unit test suite for \`syncCoversBySearch\`.
 * Tests image search queries, skipping existing files, image processing,
 * error handling, temporary file cleanup, delay ranges, and browser cleanup.
 */
describe('syncCoversBySearch', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        readdirMock.mockResolvedValue([]);
        mkdirMock.mockResolvedValue(undefined);
        renameMock.mockResolvedValue(undefined);
        unlinkMock.mockResolvedValue(undefined);
        imageSearchMock.mockResolvedValue([]);
        downloadImageBufferMock.mockResolvedValue({ buffer: Buffer.from('x'), contentType: 'image/jpeg' });
        convertBufferToWebpMock.mockResolvedValue(undefined);
        vi.spyOn(console, 'log').mockImplementation(() => {});
        vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => vi.restoreAllMocks());

    /**
     * Verifies that items with existing \`cover.*\` files in their target directory are bypassed without triggering a search.
     */
    it('skips an item whose directory already has a cover.* file', async () => {
        readdirMock.mockResolvedValue(['cover.png']);

        await syncCoversBySearch([{ id: 1, label: 'Game A', searchQuery: 'Game A box art' }], baseOptions);

        expect(imageSearchMock).not.toHaveBeenCalled();
    });

    it('searches again when only an unfinished cover file exists', async () => {
        readdirMock.mockResolvedValue(['cover.webp.tmp']);

        await syncCoversBySearch([{ id: 1, label: 'Game A', searchQuery: 'Game A box art' }], baseOptions);

        expect(imageSearchMock).toHaveBeenCalledWith('Game A box art', { engines: ['bing', 'ddg'], n: 5 });
    });

    /**
     * Verifies that \`imageSearch\` is called with the requested query and default search engines and result count.
     */
    it('searches with the given query and default engines/result count', async () => {
        imageSearchMock.mockResolvedValue(['https://example.com/a.jpg']);

        await syncCoversBySearch([{ id: 1, label: 'Game A', searchQuery: 'Game A PC box art' }], baseOptions);

        expect(imageSearchMock).toHaveBeenCalledWith('Game A PC box art', { engines: ['bing', 'ddg'], n: 5 });
    });

    /**
     * Verifies that the top search result image is downloaded, converted to \`.webp\`, and saved via a temporary \`.tmp\` path.
     */
    it('downloads the first search result and converts it to cover.webp, regardless of source content-type', async () => {
        imageSearchMock.mockResolvedValue(['https://example.com/a.jpg', 'https://example.com/b.jpg']);
        downloadImageBufferMock.mockResolvedValue({ buffer: Buffer.from('x'), contentType: 'image/gif' });

        await syncCoversBySearch([{ id: 42, label: 'Game A', searchQuery: 'q' }], baseOptions);

        expect(downloadImageBufferMock).toHaveBeenCalledWith('https://example.com/a.jpg');
        expect(convertBufferToWebpMock).toHaveBeenCalledWith(
            expect.any(Buffer),
            expect.stringContaining('cover.webp.tmp')
        );
        expect(renameMock).toHaveBeenCalledWith(
            expect.stringContaining('cover.webp.tmp'),
            expect.stringContaining('42/cover.webp')
        );
        expect(unlinkMock).not.toHaveBeenCalled();
    });

    /**
     * Verifies that the item's target subdirectory is recursively created before the downloaded cover is saved.
     */
    it('creates the item directory before saving a downloaded cover', async () => {
        imageSearchMock.mockResolvedValue(['https://example.com/a.jpg']);

        await syncCoversBySearch([{ id: 7, label: 'Game A', searchQuery: 'q' }], baseOptions);

        expect(mkdirMock).toHaveBeenCalledWith(expect.stringContaining('7'), { recursive: true });
    });

    it('searches when the item's directory does not exist yet', async () => {
        readdirMock.mockRejectedValueOnce(Object.assign(new Error('directory not found'), { code: 'ENOENT' }));

        await syncCoversBySearch([{ id: 1, label: 'Game A', searchQuery: 'q' }], baseOptions);

        expect(imageSearchMock).toHaveBeenCalledWith('q', { engines: ['bing', 'ddg'], n: 5 });
    });

    /**
     * Verifies that when no search results are returned, a warning is logged and no download attempt is made.
     */
    it('logs a warning and does not download when no image result is found', async () => {
        imageSearchMock.mockResolvedValue([]);

        await syncCoversBySearch([{ id: 1, label: 'Game A', searchQuery: 'q' }], baseOptions);

        expect(downloadImageBufferMock).not.toHaveBeenCalled();
        expect(console.log).toHaveBeenCalledWith(expect.stringContaining('No image found'));
    });

    /**
     * Verifies that search errors on individual items are caught, logged, and do not interrupt the processing of subsequent items.
     */
    it('logs an error and continues when the search itself throws', async () => {
        imageSearchMock.mockRejectedValueOnce(new Error('search failed'));

        await syncCoversBySearch(
            [
                { id: 1, label: 'Game A', searchQuery: 'q1' },
                { id: 2, label: 'Game B', searchQuery: 'q2' },
            ],
            baseOptions
        );

        expect(console.error).toHaveBeenCalledWith(expect.stringContaining('Search error'));
        expect(imageSearchMock).toHaveBeenCalledTimes(2);
    });

    /**
     * Verifies that unexpected directory read errors are propagated and the browser is still closed.
     */
    it('propagates directory read errors other than ENOENT', async () => {
        const error = Object.assign(new Error('permission denied'), { code: 'EACCES' });
        readdirMock.mockRejectedValue(error);

        await expect(
            syncCoversBySearch([{ id: 1, label: 'Game A', searchQuery: 'q' }], baseOptions)
        ).rejects.toBe(error);

        expect(imageSearchMock).not.toHaveBeenCalled();
        expect(closeBrowserMock).toHaveBeenCalledOnce();
    });

    /**
     * Verifies that temporary files are deleted if an error occurs during image download or processing.
     */
    it('cleans up the temporary file and logs download failures', async () => {
        imageSearchMock.mockResolvedValue(['https://example.com/a.jpg']);
        downloadImageBufferMock.mockRejectedValue(new Error('network down'));

        await syncCoversBySearch([{ id: 1, label: 'Game A', searchQuery: 'q' }], baseOptions);

        expect(unlinkMock).toHaveBeenCalledWith(expect.stringContaining('.tmp'));
        expect(console.error).toHaveBeenCalledWith('      ❌ Download error: network down');
    });

    it('ignores ENOENT when the temporary file is already missing during cleanup', async () => {
        imageSearchMock.mockResolvedValue(['https://example.com/a.jpg']);
        downloadImageBufferMock.mockRejectedValue(new Error('network down'));
        unlinkMock.mockRejectedValueOnce(Object.assign(new Error('file not found'), { code: 'ENOENT' }));

        await expect(
            syncCoversBySearch([{ id: 1, label: 'Game A', searchQuery: 'q' }], baseOptions)
        ).resolves.toBeUndefined();

        expect(console.error).toHaveBeenCalledWith('      ❌ Download error: network down');
    });

    /**
     * Verifies that a timout triggers a specific error message in console output.
     */
    it('logs timeout errors using their original message', async () => {
        imageSearchMock.mockResolvedValue(['https://example.com/a.jpg']);

        const error = new Error('Request timed out');
        error.name = 'TimeoutError';
        downloadImageBufferMock.mockRejectedValue(error);

        await syncCoversBySearch([{ id: 1, label: 'Game A', searchQuery: 'q' }], baseOptions);

        expect(console.error).toHaveBeenCalledWith('      ❌ Download error: Request timed out');
    });

    /**
     * Verifies that the delay between item iterations falls within the range specified by \`delayRangeMs\`.
     */
    it('waits a delay within the configured range', async () => {
        const setTimeoutSpy = vi.spyOn(global, 'setTimeout');
        await syncCoversBySearch(
            [{ id: 1, label: 'A', searchQuery: 'a' }],
            { ...baseOptions, delayRangeMs: [1000, 2000] }
        );

        const delay = setTimeoutSpy.mock.calls[0][1] as number;
        expect(delay).toBeGreaterThanOrEqual(1000);
        expect(delay).toBeLessThanOrEqual(2000);
        setTimeoutSpy.mockRestore();
    });

    /**
     * Verifies that user-defined \`searchEngines\` and \`resultsPerSearch\` options are forwarded to \`imageSearch\`.
     */
    it('respects custom search engines and result count', async () => {
        await syncCoversBySearch(
            [{ id: 1, label: 'A', searchQuery: 'a' }],
            { ...baseOptions, searchEngines: ['google'], resultsPerSearch: 3 }
        );
        expect(imageSearchMock).toHaveBeenCalledWith('a', { engines: ['google'], n: 3 });
    });

    /**
     * Verifies that \`closeBrowser\` is always called even if an item cannot be processed.
     */
    it('always closes the imgsearch browser when an item fails', async () => {
        readdirMock.mockRejectedValue(new Error('directory unavailable'));

        await expect(
            syncCoversBySearch([{ id: 1, label: 'A', searchQuery: 'a' }], baseOptions)
        ).rejects.toThrow('directory unavailable');

        expect(closeBrowserMock).toHaveBeenCalledTimes(1);
    });

    it('cleans up the temporary file when conversion fails', async () => {
        imageSearchMock.mockResolvedValue(['https://example.com/a.jpg']);
        downloadImageBufferMock.mockResolvedValue({ buffer: Buffer.from('x') });
        convertBufferToWebpMock.mockRejectedValue(new Error('conversion failed'));

        await syncCoversBySearch([{ id: 1, label: 'Game A', searchQuery: 'q' }], baseOptions);

        expect(unlinkMock).toHaveBeenCalledWith(expect.stringContaining('.tmp'));
        expect(renameMock).not.toHaveBeenCalled();
        expect(console.error).toHaveBeenCalledWith('      ❌ Download error: conversion failed');
    });
});
