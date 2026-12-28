import type { BaseQueryApi, FetchBaseQueryError } from '@reduxjs/toolkit/query';
import { SELECTION_CATEGORIES } from '@/domain/selection/categories';
import type { SelectionCategory, SelectionDocument, SelectionEntry, SelectionFileData } from '@/domain/selection/types';
import { api } from './api';

type SelectionIdentifier = {
    category: SelectionCategory;
    selectionId: string;
};

class SelectionFetchError extends Error {
    constructor(
        readonly status: number,
        readonly data: string
    ) {
        super(`Selection request failed with status ${status}`);
        this.name = 'SelectionFetchError';
    }
}

function getSelectionIdentifiers(document: SelectionDocument): SelectionIdentifier[] {
    const identifiersByCategory = {
        games: ['games', document.games],
        backlog: ['backlog', document.backlog],
        dlcs: ['dlcs', document.dlcs],
        planning: ['planning', document.planning],
    } satisfies { [K in SelectionCategory]: readonly [K, readonly string[]] };

    return Object.values(identifiersByCategory).flatMap(([category, selectionIds]) =>
        selectionIds.map(selectionId => ({ category, selectionId }))
    );
}

function getSelectionUrl({ category, selectionId }: SelectionIdentifier): string {
    return `/catalog-data/${category}/${encodeURIComponent(selectionId)}.json`;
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
        throw new SelectionFetchError(response.status, await response.text());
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
    if (reason instanceof SelectionFetchError) {
        return { status: reason.status, data: reason.data };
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
