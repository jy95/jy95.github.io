export interface PublishedContent {
    title: string;
    platform: number;
    videoId?: string | null;
    playlistId?: string | null;
}

export interface DlcGroup {
    id: string;
    game_title: string;
    dlcs: readonly PublishedContent[];
}

export interface Platform {
    id: number;
    name: string;
}

export interface Duration {
    hours?: number;
    minutes?: number;
    seconds?: number;
}

export interface Stats {
    general?: {
        games?: {total?: number; total_available?: number};
        duration?: {total?: Duration; total_available?: Duration};
    };
}

export interface LlmContextData {
    games: readonly PublishedContent[];
    dlcs: readonly DlcGroup[];
    platforms: readonly Platform[];
    stats: Stats;
    backlog: readonly unknown[];
    planning: readonly unknown[];
}

export interface LlmContextSourcePaths {
    games: string;
    dlcs: string;
    platforms: string;
    stats: string;
    backlog: string;
    planning: string;
}

export interface LlmContextOutputPaths {
    summary: string;
    full: string;
}
