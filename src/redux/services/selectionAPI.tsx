import type { BaseQueryApi, FetchBaseQueryError } from '@reduxjs/toolkit/query';
import { SELECTION_CATEGORIES } from '@/domain/selection/categories';
import type { SelectionCategory, SelectionDocument, SelectionEntry, SelectionFileData } from '@/domain/selection/types';
import { api } from './api';

const MAX_CONCURRENT_REQUESTS = 8;

type SelectionIdentifier = {
    category: SelectionCategory;
    selectionId: string;
};

function getCategoryIdentifiers(
    document: SelectionDocument,
    category: SelectionCategory
): SelectionIdentifier[] {
    switch (category) {
        case 'games':
            return document.games.map(selectionId => ({ category, selectionId }));
        case 'backlog':
            return document.backlog.map(selectionId => ({ category, selectionId }));
        case 'dlcs':
            return document.dlcs.map(selectionId => ({ category, selectionId }));
        case 'planning':
            return document.planning.map(selectionId => ({ category, selectionId }));
    }
}

function getSelectionIdentifiers(document: SelectionDocument): SelectionIdentifier[] {
    return SELECTION_CATEGORIES.flatMap(category => getCategoryIdentifiers(document, category));
}

function getSelectionUrl({ category, selectionId }: SelectionIdentifier): string {
    return `/selection-data/${category}/${encodeURIComponent(selectionId)}.json`;
}

function getSelectionSource(category: SelectionCategory): SelectionEntry['source'] {
    if (category === 'backlog') return 'backlog';
    if (category === 'planning') return 'planning';
    return 'published';
}

async function fetchSelectionEntry(
    identifier: SelectionIdentifier,
    signal: AbortSignal
): Promise<SelectionEntry | undefined | FetchBaseQueryError> {
    try {
        const response = await fetch(getSelectionUrl(identifier), { signal });

        if (response.status === 404) return undefined;
        if (!response.ok) {
            return { status: response.status, data: await response.text() };
        }

        const game = await response.json() as SelectionFileData[typeof identifier.category];

        return {
            source: getSelectionSource(identifier.category),
            category: identifier.category,
            selectionId: identifier.selectionId,
            game,
        } as SelectionEntry;
    } catch (error: unknown) {
        return {
            status: 'FETCH_ERROR',
            error: error instanceof Error ? error.message : 'Unknown fetch error',
        };
    }
}

/** Fetches every selected item separately while limiting simultaneous requests. */
export async function fetchSelectionEntries(
    document: SelectionDocument,
    { signal }: Pick<BaseQueryApi, 'signal'>
): Promise<{ data: SelectionEntry[] } | { error: FetchBaseQueryError }> {
    const identifiers = getSelectionIdentifiers(document);
    const entries: SelectionEntry[] = [];
    let failure: FetchBaseQueryError | undefined;

    for (let index = 0; index < identifiers.length; index += MAX_CONCURRENT_REQUESTS) {
        const batch = identifiers.slice(index, index + MAX_CONCURRENT_REQUESTS);
        const results = await Promise.all(batch.map(identifier => fetchSelectionEntry(identifier, signal)));

        failure ??= results.find(
            (result): result is FetchBaseQueryError => result !== undefined && !('source' in result)
        );

        entries.push(...results.filter((result): result is SelectionEntry => result !== undefined));
    }

    return failure ? { error: failure } : { data: entries };
}

export const selectionAPI = api.injectEndpoints({
    endpoints: builder => ({
        getSelectionEntries: builder.query<SelectionEntry[], SelectionDocument>({
            queryFn: fetchSelectionEntries,
        }),
    }),
});

export const { useGetSelectionEntriesQuery } = selectionAPI;
