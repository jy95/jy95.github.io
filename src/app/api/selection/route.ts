import { NextResponse } from 'next/server';
import { isSelectionDocument } from '@/domain/selection/validation';
import { loadSelectionEntries } from '@/features/selection/catalogue';

export async function POST(request: Request) {
    let document: unknown;

    try {
        document = await request.json();
    } catch {
        return NextResponse.json({ error: 'Invalid selection document' }, { status: 400 });
    }

    if (!isSelectionDocument(document)) {
        return NextResponse.json({ error: 'Invalid selection document' }, { status: 400 });
    }

    return NextResponse.json(await loadSelectionEntries(document));
}
