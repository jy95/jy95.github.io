import { writeJsonFile } from "./runExtractor";
import type { Database } from "better-sqlite3";

interface TierCategory {
  slug: string;
}

interface BaseTierEntry {
  category_slug: string;
}

/**
 * Generic helper to fetch tier categories, execute a SQL query, 
 * map database rows into target objects, and write out a JSON file.
 */
export async function extractAndSaveTierList<
  TRow extends BaseTierEntry,
  TResult
>(
  db: Database,
  outputPath: string,
  query: string,
  mapFn: (row: TRow) => TResult
): Promise<void> {

  // 1. Execute query
  const rows = db.prepare(query).all() as TRow[];

  // 2. Group by
  const groupedItems = Object.groupBy(
    rows,
    ({ category_slug }) => category_slug
  );

  // 3. Map items
  const result = Object.fromEntries(
    Object.entries(groupedItems).map(([category, items]) => [
      category,
      (items as TRow[]).map(mapFn)
    ])
  );

  // 4. Persist to disk
  await writeJsonFile(outputPath, result);
}