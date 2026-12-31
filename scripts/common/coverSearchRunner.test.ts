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

const { convertBufferToWebpMock } = vi.hoisted(() => ({ convertBufferToWebp: convertBufferToWebpMock }));
vi.mock('./imageConvert', () => ({ convertBufferToWebp: convertBufferToWebpMock }));

const { syncCoversBySearch } = await import('./coverSearchRunner');

const baseOptions = {
    outputRoot: '/pub/backlogcovers',
    delayRangeMs: [0, 0] as [number, number],
};
const item = { id: 1, label: 'Game A', searchQuery: 'Game A box art' };

describe('syncCoversBySearch', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        readdirMock.mockResolvedValue([]);
        mkdirMock.mockResolvedValue(undefined);
        renameMock.mockResolvedValue(undefined);
        unlinkMock.mockResolvedValue(undefined);
        imageSearchMock.mockResolvedValue([]);
        downloadImageBufferMock.mockResolvedValue({ buffer: Buffer.from('image') });
        convertBufferToWebpMock.mockResolvedValue(undefined);
        vi.spyOn(console, 'log').mockImplementation(() => {});
        vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => vi.restoreAllMocks());

    it('skips an item that already has a cover', async () => {
        readdirMock.mockResolvedValue(['cover.png']);

        await syncCoversBySearch([item], baseOptions);

        expect(imageSearchMock).not.toHaveBeenCalled();
        expect(mkdirMock).not.toHaveBeenCalled();
    });

    it('searches again when only an unfinished cover file exists', async () => {
        readdirMock.mockResolvedValue(['cover.webp.tmp']);

        await syncCoversBySearch([item], baseOptions);

        expect(imageSearchMock).toHaveBeenCalledWith(item.searchQuery, {
            engines: ['bing', 'ddg'],
            n: 5,
        });
    });

    it("searches when the item's directory is missing", async () => {
        readdirMock.mockRejectedValueOnce(Object.assign(new Error('directory not found'), { code: 'ENOENT' }));

        await syncCoversBySearch([item], baseOptions);

        expect(imageSearchMock).toHaveBeenCalledWith(item.searchQuery, {
            engines: ['bing', 'ddg'],
            n: 5,
        });
    });

    it('downloads the first result and saves it as WebP', async () => {
        imageSearchMock.mockResolvedValue(['https://example.com/first.jpg', 'https://example.com/second.jpg']);

        await syncCoversBySearch([{ ...item, id: 42 }], baseOptions);

        expect(downloadImageBufferMock).toHaveBeenCalledWith('https://example.com/first.jpg');
        expect(convertBufferToWebpMock).toHaveBeenCalledWith(
            expect.any(Buffer),
            expect.stringContaining('42/cover.webp.tmp')
        );
        expect(renameMock).toHaveBeenCalledWith(
            expect.stringContaining('42/cover.webp.tmp'),
            expect.stringContaining('42/cover.webp')
        );
        expect(unlinkMock).not.toHaveBeenCalled();
    });

    it('creates the item directory before saving a cover', async () => {
        imageSearchMock.mockResolvedValue(['https://example.com/cover.jpg']);

        await syncCoversBySearch([item], baseOptions);

        expect(mkdirMock).toHaveBeenCalledWith(expect.stringContaining('/1'), { recursive: true });
    });

    it('logs a warning when no image is found', async () => {
        await syncCoversBySearch([item], baseOptions);

        expect(downloadImageBufferMock).not.toHaveBeenCalled();
        expect(console.log).toHaveBeenCalledWith(expect.stringContaining('No image found'));
    });

    it('continues with the next item when image search fails', async () => {
        imageSearchMock.mockRejectedValueOnce(new Error('search failed'));

        await syncCoversBySearch([item, { ...item, id: 2 }], baseOptions);

        expect(console.error).toHaveBeenCalledWith('    ❌ Search error: search failed');
        expect(imageSearchMock).toHaveBeenCalledTimes(2);
    });

    it('uses custom search engines and result count', async () => {
        await syncCoversBySearch([item], {
            ...baseOptions,
            searchEngines: ['google'],
            resultsPerSearch: 3,
        });

        expect(imageSearchMock).toHaveBeenCalledWith(item.searchQuery, {
            engines: ['google'],
            n: 3,
        });
    });

    it('waits within the configured delay range', async () => {
        const setTimeoutSpy = vi.spyOn(global, 'setTimeout');

        await syncCoversBySearch([item], {
            ...baseOptions,
            delayRangeMs: [1000, 2000],
        });

        const delay = setTimeoutSpy.mock.calls[0][1] as number;
        expect(delay).toBeGreaterThanOrEqual(1000);
        expect(delay).toBeLessThanOrEqual(2000);
    });

    it('propagates unexpected directory read errors and closes the browser', async () => {
        const error = Object.assign(new Error('permission denied'), { code: 'EACCES' });
        readdirMock.mockRejectedValue(error);

        await expect(syncCoversBySearch([item], baseOptions)).rejects.toBe(error);

        expect(imageSearchMock).not.toHaveBeenCalled();
        expect(closeBrowserMock).toHaveBeenCalledOnce();
    });

    it('logs download errors and removes the temporary file', async () => {
        imageSearchMock.mockResolvedValue(['https://example.com/cover.jpg']);
        downloadImageBufferMock.mockRejectedValue(new Error('network down'));

        await syncCoversBySearch([item], baseOptions);

        expect(unlinkMock).toHaveBeenCalledWith(expect.stringContaining('.tmp'));
        expect(console.error).toHaveBeenCalledWith('      ❌ Download error: network down');
    });

    it('ignores a missing temporary file during cleanup', async () => {
        imageSearchMock.mockResolvedValue(['https://example.com/cover.jpg']);
        downloadImageBufferMock.mockRejectedValue(new Error('network down'));
        unlinkMock.mockRejectedValueOnce(Object.assign(new Error('file not found'), { code: 'ENOENT' }));

        await expect(syncCoversBySearch([item], baseOptions)).resolves.toBeUndefined();

        expect(console.error).toHaveBeenCalledWith('      ❌ Download error: network down');
    });

    it('does not hide the download error when temporary file cleanup fails', async () => {
        imageSearchMock.mockResolvedValue(['https://example.com/cover.jpg']);
        downloadImageBufferMock.mockRejectedValue(new Error('network down'));
        unlinkMock.mockRejectedValueOnce(Object.assign(new Error('permission denied'), { code: 'EACCES' }));

        await syncCoversBySearch([item], baseOptions);

        expect(console.error).toHaveBeenCalledWith('      ❌ Download error: network down');
        expect(console.error).toHaveBeenCalledWith('      ❌ Temporary file cleanup error: permission denied');
    });

    it('cleans up the temporary file when conversion fails', async () => {
        imageSearchMock.mockResolvedValue(['https://example.com/cover.jpg']);
        convertBufferToWebpMock.mockRejectedValue(new Error('conversion failed'));

        await syncCoversBySearch([item], baseOptions);

        expect(unlinkMock).toHaveBeenCalledWith(expect.stringContaining('.tmp'));
        expect(renameMock).not.toHaveBeenCalled();
        expect(console.error).toHaveBeenCalledWith('      ❌ Download error: conversion failed');
    });

    it('closes the browser when an item cannot be processed', async () => {
        readdirMock.mockRejectedValue(new Error('directory unavailable'));

        await expect(syncCoversBySearch([item], baseOptions)).rejects.toThrow('directory unavailable');

        expect(closeBrowserMock).toHaveBeenCalledOnce();
    });
});
