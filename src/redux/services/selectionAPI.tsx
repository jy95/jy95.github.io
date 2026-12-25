import type { BaseQueryApi, FetchBaseQueryError } from '@reduxjs/toolkit/query';
import { SELECTION_CATEGORIES } from '@/domain/selection/categories';
import type { SelectionCategory, SelectionDocument, SelectionEntry, SelectionFileData } from '@/domain/selection/types';
import { api } from './api';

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

function getSelectionSource(category: SelectionCategory): Exclude<SelectionEntry['source'], 'missing'> {
    if (category === 'backlog') return 'backlog';
    if (category === 'planning') return 'planning';
    return 'published';
}

async function fetchSelectionEntry(
    identifier: SelectionIdentifier,
    signal: AbortSignal
): Promise<SelectionEntry | undefined> {
    const response = await fetch(getSelectionUrl(identifier), { signal });

    if (response.status === 404) return undefined;
    if (!response.ok) {
        throw { status: response.status, data: await response.text() } satisfies FetchBaseQueryError;
    }

    const game = await response.json() as SelectionFileData[typeof identifier.category];

    return {
        source: getSelectionSource(identifier.category),
        category: identifier.category,
        selectionId: identifier.selectionId,
        game,
    } as SelectionEntry;
}

function toFetchError(reason: unknown): FetchBaseQueryError {
    if (typeof reason === 'object' && reason !== null && 'status' in reason) {
        return reason as FetchBaseQueryError;
    }

    return {
        status: 'FETCH_ERROR',
        error: reason instanceof Error ? reason.message : 'Unknown fetch error',
    };
}

/** Fetches every selected item separately and lets the browser manage request concurrency. */
export async function fetchSelectionEntries(
    document: SelectionDocument,
    { signal }: Pick<BaseQueryApi, 'signal'>
): Promise<{ data: SelectionEntry[] } | { error: FetchBaseQueryError }> {
    const results = await Promise.allSettled(
        getSelectionIdentifiers(document).map(identifier => fetchSelectionEntry(identifier, signal))
    );

    const failure = results.find((result): result is PromiseRejectedResult => result.status === 'rejected');
    if (failure) return { error: toFetchError(failure.reason) };

    return {
        data: results
            .filter((result): result is PromiseFulfilledResult<SelectionEntry | undefined> => result.status === 'fulfilled')
            .flatMap(result => result.value === undefined ? [] : [result.value]),
    };
}

export const selectionAPI = api.injectEndpoints({
    endpoints: builder => ({
        getSelectionEntries: builder.query<SelectionEntry[], SelectionDocument>({
            queryFn: fetchSelectionEntries,
        }),
    }),
});

export const { useGetSelectionEntriesQuery } = selectionAPI;
