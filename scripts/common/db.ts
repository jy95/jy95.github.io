import Database from 'better-sqlite3';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

import type { Options } from 'better-sqlite3';

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * Path to the canonical GamesPassionFR SQLite database, resolved relative
 * to this module (scripts/common/db.ts -> repo root).
 */
export function getDatabasePath(): string {
    return resolve(__dirname, '..', '..', 'GamesPassionFR.db');
}

/**
 * Opens the canonical GamesPassionFR database.
 *
 * Centralizes the `resolve(__dirname, ...) + new Database(...)` pair that
 * used to be duplicated (with slightly different options each time) across
 * generateJsonFiles.ts, automatedTasks.ts, findPublishedGames.ts,
 * hltb_fetcher.ts and generate-playlist-csv.ts.
 *
 * @param options Forwarded verbatim to better-sqlite3 (readonly, verbose, ...).
 */
export function openDatabase(options: Options = { verbose: console.log }): Database.Database {
    return new Database(getDatabasePath(), options);
}

/**
 * Opens the database, runs `fn`, and guarantees
 * `db.close()` even if `fn` throws or rejects.
 */
export async function withDatabase<T>(
    options: Options,
    fn: (db: Database.Database) => T | Promise<T>,
) : Promise<T> {

    let db: Database.Database | undefined;
    try {
        db = openDatabase(options);
        return await fn(db);
    } finally {
        db?.close();
    }
}