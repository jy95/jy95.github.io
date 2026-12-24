import { encodeSelection, decodeSelection, toBase64Url, compress } from './sharing';
import { emptySelection } from '@/domain/selection/operations';

afterEach(() => vi.restoreAllMocks());

it('keeps decoding the existing shared selection URL unchanged', async () => {
    const expected = {
        games: ['PLRfhDHeBTBJ6FTJ2LSrdL4MaFM1Pl5nfo', 'PLRfhDHeBTBJ4VxR6N3cG5Jaasb3ovntPQ', 'L7R_LBBOPEk', 'PLRfhDHeBTBJ6RBqsJ0WYOOaL5wohZTbxw', 'PLRfhDHeBTBJ53yF5vIimEuhh4JbBQF5l4', 'PLRfhDHeBTBJ6POjMkqqeCliq5jrCWagcg', 'PLRfhDHeBTBJ7gvlHCEXz7XFPkHVTCZpao', 'PLRfhDHeBTBJ4s03iZ1UDggaenmv_YDqzE', 'AVwWGO0Zocs'],
        backlog: ['207', '136'],
        dlcs: ['mu3quLXf9qI', 'PLRfhDHeBTBJ7U7XHzOSTBvaVkkd0dOAE8', 'eLrB7e_YZVY', 'xIauiKHhmyc'],
        planning: ['PLRfhDHeBTBJ5KDoHmDZpEkos5dgvTwHR-', 'PLRfhDHeBTBJ62ZYUUxF6M2NyjpoRN_CEB'],
    };
    expect(await decodeSelection('ZZHbboJQEEX_ZZ5pguCBtm8eLiKiIAIKjTFHwANyEykXbfrvjX0rfZ2s2ZlZ-wsoKeIG3j_AMuxzImsxdrAuqI7OGdtbZExXRF1NrByV5wqYP9DUG2xhzYdzpBPSnPiqKz-tDTBgiPbRwNi0lGy0Iti4bnR255smMVBfJYFzGvoRhPi7irpFWihtkkz1E96oKJ-OkyzzssrqOpbytEaXm7QjNKQjSKRdrknK_iHuVSvTPEcKruTfGw3Lp8HElSklcVl0R1-uHwowMPP63dxkgyps4MDAiYRZXtGnKo4VgYEJLzznUR7--itavm6N_fmtXozPcMW99jC3Du6Il2URG5kz5RUYiI0bFuOjH3g-MDAsSJsutaS4h8_ca07KMi3puBu0lCutkIOrklUNimjn9Jr9MtbDBb7rDqqw4tb3y7Wy10dJwXD4_gE')).toEqual(expected);
});

it('round trips all categories and missing identifiers without storage writes', async () => {
    const write = vi.spyOn(Storage.prototype, 'setItem');
    const document = { games: ['missing'], backlog: ['same'], planning: ['same'], dlcs: ['ghost'] };
    expect(await decodeSelection(await encodeSelection(document))).toEqual(document);
    expect(write).not.toHaveBeenCalled();
});
it.each(['!!!', '', 'A', 'a=', 'ab', 'not_compressed'])('rejects malformed Base64 or compression: %s', async param => {
    expect(await decodeSelection(param)).toBeNull();
});
it.each(['null', '{}', '[]', '{', JSON.stringify({ ...emptySelection(), games: [42] }), JSON.stringify({ ...emptySelection(), extra: [] })])('rejects JSON or document shape %s', async text => {
    const param = toBase64Url(await compress(new TextEncoder().encode(text)));
    expect(await decodeSelection(param)).toBeNull();
});
it('rejects malformed UTF-8', async () => {
    expect(await decodeSelection(toBase64Url(await compress(new Uint8Array([0xc3, 0x28]))))).toBeNull();
});
it('reports unavailable compression support', async () => {
    vi.stubGlobal('CompressionStream', undefined);
    try { await expect(encodeSelection(emptySelection())).rejects.toThrow(); }
    finally { vi.unstubAllGlobals(); }
});

it('rejects invalid documents before compressing', async () => {
    const compression = vi.fn();
    vi.stubGlobal('CompressionStream', compression);
    try {
        const invalid = { ...emptySelection(), extra: [] };
        await expect(encodeSelection(invalid)).rejects.toThrow('invalid');
        expect(compression).not.toHaveBeenCalled();
    } finally { vi.unstubAllGlobals(); }
});

it('rejects truncated compressed documents', async () => {
    const bytes = await compress(new TextEncoder().encode(JSON.stringify(emptySelection())));
    expect(await decodeSelection(toBase64Url(bytes.slice(0, -1)))).toBeNull();
});

it.each(['CompressionStream', 'DecompressionStream'] as const)('propagates %s failures even after partial output', async name => {
    const encoded = await encodeSelection(emptySelection());
    vi.stubGlobal(name, class {
        readable: ReadableStream<Uint8Array>;
        writable: WritableStream<Uint8Array>;
        constructor() {
            const stream = new TransformStream<Uint8Array, Uint8Array>({
                transform(_chunk, controller) {
                    controller.enqueue(new TextEncoder().encode(JSON.stringify(emptySelection())));
                },
                flush() { throw new Error('stream failed'); },
            });
            this.readable = stream.readable;
            this.writable = stream.writable;
        }
    });
    try {
        if (name === 'CompressionStream') {
            await expect(encodeSelection(emptySelection())).rejects.toThrow('stream failed');
        } else {
            expect(await decodeSelection(encoded)).toBeNull();
        }
    } finally { vi.unstubAllGlobals(); }
});

it('fails cleanly when decompression support is unavailable', async () => {
    const encoded = await encodeSelection(emptySelection());
    vi.stubGlobal('DecompressionStream', undefined);
    try { expect(await decodeSelection(encoded)).toBeNull(); }
    finally { vi.unstubAllGlobals(); }
});
