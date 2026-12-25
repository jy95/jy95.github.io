import type { BaseQueryApi, FetchBaseQueryError } from '@reduxjs/toolkit/query';
import { SELECTION_CATEGORIES } from '@/domain/selection/categories';
import type { SelectionCategory, SelectionDocument, SelectionEntry } from '@/domain/selection/types';
import { api } from './api';

const MAX_CONCURRENT_REQUESTS = 8;

type SelectionIdentifier = {
    category: SelectionCategory;
    selectionId: string;
};

function getSelectionIdentifiers(document: SelectionDocument): SelectionIdentifier[] {
    return SELECTION_CATEGORIES.flatMap(category =>
        document[category].map(selectionId => ({ category, selectionId }))
    );
}

function getSelectionUrl({ category, selectionId }: SelectionIdentifier): string {
    return `/selection-data/${category}/${encodeURIComponent(selectionId)}.json`;
}

/** Fetches every selected item separately while limiting simultaneous requests. */
export async function fetchSelectionEntries(
    document: SelectionDocument,
    { signal }: Pick<BaseQueryApi, 'signal'>
): Promise<{ data: SelectionEntry[] } | { error: FetchBaseQueryError }> {
    const identifiers = getSelectionIdentifiers(document);
    const entries: (SelectionEntry | undefined)[] = new Array(identifiers.length);
    let nextIndex = 0;
    let failure: FetchBaseQueryError | undefined;

    async function fetchNext(): Promise<void> {
        while (nextIndex < identifiers.length) {
            const index = nextIndex++;
            const identifier = identifiers[index];

            try {
                const response = await fetch(getSelectionUrl(identifier), { signal });

                if (response.status === 404) continue;
                if (!response.ok) {
                    failure ??= { status: response.status, data: await response.text() };
                    continue;
                }

                entries[index] = await response.json() as SelectionEntry;
            } catch (error) {
                failure ??= {
                    status: 'FETCH_ERROR',
                    error: error instanceof Error ? error.message : 'Unknown fetch error',
                };
            }
        }
    }

    await Promise.all(
        Array.from(
            { length: Math.min(MAX_CONCURRENT_REQUESTS, identifiers.length) },
            () => fetchNext()
        )
    );

    return failure
        ? { error: failure }
        : { data: entries.filter((entry): entry is SelectionEntry => entry !== undefined) };
}

export const selectionAPI = api.injectEndpoints({
    endpoints: builder => ({
        getSelectionEntries: builder.query<SelectionEntry[], SelectionDocument>({
            queryFn: fetchSelectionEntries,
        }),
    }),
});

export const { useGetSelectionEntriesQuery } = selectionAPI;
