"use client";

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { GAME_FILTER_KEYS, filtersToSearchParams, searchParamsToFilters } from '@/lib/gamesFilterUtils';
import type { GameFilters } from '@/types/gamesFilters';

const NONE: string[] = [];

// Title typing replaces the current entry; discrete filter changes create history.
const FILTER_HISTORY_POLICY = {
    titleChange: 'replace',
    otherChange: 'push',
} as const;

/**
 * Keep the newest requested query visible while the asynchronous router catches up.
 * A URL change acknowledges requests up to that query; an unrelated change (such as
 * browser back/forward) discards the pending requests.
 */
function usePendingNavigationQuery(query: string) {
    const [{ seen, queue }, setState] = useState({ seen: query, queue: NONE });

    // Reconcile during render so consumers never briefly see stale URL filters.
    if (seen !== query) {
        const reached = queue.indexOf(query);
        setState({ seen: query, queue: reached === -1 ? NONE : queue.slice(reached + 1) });
    }

    const current = queue.at(-1) ?? query;

    function enqueue(next: string) {
        setState(state => ({ ...state, queue: [...state.queue, next] }));
    }

    return { current, enqueue };
}

/**
 * Replace only filter params, retaining unrelated query params on the current URL.
 */
export function buildNextGamesFiltersQuery(
    current: string,
    filters: GameFilters,
    changes: Partial<GameFilters>,
) {
    const params = new URLSearchParams(current);

    GAME_FILTER_KEYS.forEach(key => {
        params.delete(key);
    });

    filtersToSearchParams({ ...filters, ...changes }).forEach((value, key) => {
        params.append(key, value);
    });

    return params.toString();
}

function getHistoryMethod(changes: Partial<GameFilters>) {
    return 'title' in changes ? FILTER_HISTORY_POLICY.titleChange : FILTER_HISTORY_POLICY.otherChange;
}

/**
 * Game filters stored in the URL query string (shareable, survives refresh and back/forward).
 *
 * The pending-navigation hook keeps controlled inputs stable while router navigation
 * is asynchronous and reconciles that temporary state with browser navigation.
 */
export function useGamesFilters() {
    const router = useRouter();
    const pathname = usePathname();
    const query = useSearchParams().toString();
    const { current, enqueue } = usePendingNavigationQuery(query);
    const filters = useMemo(() => searchParamsToFilters(new URLSearchParams(current)), [current]);

    function updateFilters(changes: Partial<GameFilters>) {
        const next = buildNextGamesFiltersQuery(current, filters, changes);
        if (next === current) return;

        enqueue(next);

        const navigate = router[getHistoryMethod(changes)];
        navigate(next ? `${pathname}?${next}` : pathname, { scroll: false });
    }

    return { filters, updateFilters };
}