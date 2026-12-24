import { NextResponse } from 'next/server';
import { isSelectionDocument } from '@/domain/selection/validation';
import { loadSelectionEntries } from '@/features/selection/catalogue';

const INVALID_SELECTION_RESPONSE = {
    error: 'Invalid selection document',
};

export async function POST(request: Request) {
    // The request body is untrusted: validate its complete shape before loading any data.
    let parsedBody: unknown;

    try {
        parsedBody = await request.json();
    } catch {
        return NextResponse.json(INVALID_SELECTION_RESPONSE, { status: 400 });
    }

    if (!isSelectionDocument(parsedBody)) {
        return NextResponse.json(INVALID_SELECTION_RESPONSE, { status: 400 });
    }

    const selectedEntries = await loadSelectionEntries(parsedBody);
    return NextResponse.json(selectedEntries);
}
