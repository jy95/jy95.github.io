import type { SelectionDocument, SelectionEntry } from '@/domain/selection/types';
import { api } from './api';

export const selectionAPI = api.injectEndpoints({
    endpoints: builder => ({
        getSelectionEntries: builder.query<SelectionEntry[], SelectionDocument>({
            query: selectionDocument => ({
                url: '/selection',
                method: 'POST',
                body: selectionDocument,
            }),
        }),
    }),
});

export const { useGetSelectionEntriesQuery } = selectionAPI;
