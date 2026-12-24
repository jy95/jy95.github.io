import type { SelectionDocument, SelectionEntry } from '@/domain/selection/types';
import { api } from './api';

export const selectionAPI = api.injectEndpoints({
    endpoints: builder => ({
        getSelectionEntries: builder.query<SelectionEntry[], SelectionDocument>({
            query: document => ({
                url: '/selection',
                method: 'POST',
                body: document,
            }),
        }),
    }),
});

export const { useGetSelectionEntriesQuery } = selectionAPI;
