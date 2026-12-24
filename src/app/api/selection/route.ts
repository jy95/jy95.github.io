import { NextResponse } from 'next/server';
import { isSelectionDocument } from '@/domain/selection/validation';
import { loadSelectionEntries } from '@/features/selection/catalogue';

const MAX_REQUEST_BYTES = 256 * 1024;
const MAX_SELECTION_IDS = 5_000;
const MAX_SELECTION_ID_LENGTH = 256;

const INVALID_SELECTION_RESPONSE = {
    error: 'Invalid selection document',
};

const OVERSIZED_SELECTION_RESPONSE = {
    error: 'Selection document exceeds the allowed limits',
};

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
        || allSelectionIds.some(id => id.length === 0 || id.length > MAX_SELECTION_ID_LENGTH);
}

export async function POST(request: Request) {
    // Reject known oversized requests before reading the body.
    const declaredLength = request.headers.get('content-length');
    if (declaredLength !== null && Number(declaredLength) > MAX_REQUEST_BYTES) {
        return NextResponse.json(OVERSIZED_SELECTION_RESPONSE, { status: 413 });
    }

    // The request body is untrusted: validate its size and complete shape before loading data.
    let requestBody: string;
    try {
        requestBody = await request.text();
    } catch {
        return NextResponse.json(INVALID_SELECTION_RESPONSE, { status: 400 });
    }

    if (new TextEncoder().encode(requestBody).byteLength > MAX_REQUEST_BYTES) {
        return NextResponse.json(OVERSIZED_SELECTION_RESPONSE, { status: 413 });
    }

    let parsedBody: unknown;
    try {
        parsedBody = JSON.parse(requestBody);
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
