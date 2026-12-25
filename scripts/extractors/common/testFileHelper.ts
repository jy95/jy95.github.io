import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { rmSync, existsSync } from 'node:fs';

/**
 * Gives every extractor test its own throwaway output path under the OS
 * tmpdir (kept away from Vite/Vitest file watchers), plus a cleanup
 * function to remove it afterwards. Mirrors the isolation strategy already
 * used by `scripts/tasks/testDbHelper.ts` for database copies.
 */
export function tempOutputPath(name: string, extension = 'json'): { path: string; cleanup: () => void } {
    const path = resolve(tmpdir(), `yt-gaming-test-${name}-${randomUUID()}.${extension}`);
    return {
        path,
        cleanup: () => {
            if (existsSync(path)) {
                try {
                    rmSync(path, { recursive: true, force: true });
                } catch {
                    // Ignore — matches the tolerant cleanup style of testDbHelper.ts
                }
            }
        },
    };
}