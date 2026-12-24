import { NextResponse } from 'next/server';
import { isSelectionDocument } from '@/domain/selection/validation';
import { loadSelectionEntries } from '@/features/selection/catalogue';

const MAX_REQUEST_BYTES = 2 * 1024 * 1024;
const MAX_SELECTION_IDS = 50_000;
const MAX_SELECTION_ID_LENGTH = 256;

const INVALID_SELECTION_RESPONSE = {
    error: 'Invalid selection document',
};

const OVERSIZED_SELECTION_RESPONSE = {
    error: 'Selection document exceeds the allowed limits',
};

type RequestBodyResult =
    | { status: 'ok'; text: string }
    | { status: 'invalid' }
    | { status: 'too-large' };

/** Reads the body incrementally so an oversized request is stopped before full buffering. */
async function readRequestBody(request: Request): Promise<RequestBodyResult> {
    const reader = request.body?.getReader();
    if (!reader) return { status: 'invalid' };

    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            totalBytes += value.byteLength;
            if (totalBytes > MAX_REQUEST_BYTES) {
                await reader.cancel();
                return { status: 'too-large' };
            }

            chunks.push(value);
        }

        const bodyBytes = new Uint8Array(totalBytes);
        let offset = 0;

        for (const chunk of chunks) {
            bodyBytes.set(chunk, offset);
            offset += chunk.byteLength;
        }

        return {
            status: 'ok',
            text: new TextDecoder('utf-8', { fatal: true }).decode(bodyBytes),
        };
    } catch {
        return { status: 'invalid' };
    } finally {
        reader.releaseLock();
    }
}

function exceedsSelectionLimits(selectionDocument: {
    games: string[];
    backlog: string[];
    dlcs: string[];
    planning: string[];
}): boolean {
    const allSelectionIds = [
        ...selectionDocument.games,
        ...selectionDocument.backlog,
        ...selectionDocument.dlcs,
        ...selectionDocument.planning,
    ];

    return allSelectionIds.length > MAX_SELECTION_IDS
        || allSelectionIds.some(id => id.length > MAX_SELECTION_ID_LENGTH);
}

export async function POST(request: Request) {
    // Reject known oversized requests before reading the body.
    const declaredLength = request.headers.get('content-length');
    if (declaredLength !== null && Number(declaredLength) > MAX_REQUEST_BYTES) {
        return NextResponse.json(OVERSIZED_SELECTION_RESPONSE, { status: 413 });
    }

    // Validate request size and document shape before touching catalogue data.
    const bodyResult = await readRequestBody(request);
    if (bodyResult.status === 'too-large') {
        return NextResponse.json(OVERSIZED_SELECTION_RESPONSE, { status: 413 });
    }
    if (bodyResult.status === 'invalid') {
        return NextResponse.json(INVALID_SELECTION_RESPONSE, { status: 400 });
    }

    let parsedBody: unknown;
    try {
        parsedBody = JSON.parse(bodyResult.text);
    } catch {
        return NextResponse.json(INVALID_SELECTION_RESPONSE, { status: 400 });
    }

    if (!isSelectionDocument(parsedBody)) {
        return NextResponse.json(INVALID_SELECTION_RESPONSE, { status: 400 });
    }

    if (exceedsSelectionLimits(parsedBody)) {
        return NextResponse.json(OVERSIZED_SELECTION_RESPONSE, { status: 413 });
    }

    const selectedEntries = await loadSelectionEntries(parsedBody);
    return NextResponse.json(selectedEntries);
}
