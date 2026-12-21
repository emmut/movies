import { createSearchIndexReader } from '@movies/db/search-index';
import { Database } from '@movies/services/database';
import { FuzzySearch } from '@movies/services/fuzzy-search';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Effect, Layer } from 'effect';
import { describe, expect, it, vi } from 'vite-plus/test';

vi.mock('@movies/db/search-index', () => ({ createSearchIndexReader: vi.fn() }));

function lookup(database?: NodePgDatabase) {
  const layer = FuzzySearch.layer.pipe(Layer.provide(Layer.succeed(Database, { db: database })));
  return FuzzySearch.use((search) => search('alien', { limit: 10 })).pipe(Effect.provide(layer));
}

describe('fuzzy search database binding', () => {
  it('keeps a preview without a database on TMDB-only behavior', async () => {
    expect(await Effect.runPromise(lookup())).toEqual([]);
    expect(createSearchIndexReader).not.toHaveBeenCalled();
  });

  it('uses the shared pool and forwards lookups to the canonical SQL reader', async () => {
    const database = {} as NodePgDatabase;
    const searchIndexFuzzy = vi.fn().mockResolvedValue([]);
    vi.mocked(createSearchIndexReader).mockReturnValue({ searchIndexFuzzy });

    expect(await Effect.runPromise(lookup(database))).toEqual([]);
    expect(createSearchIndexReader).toHaveBeenCalledExactlyOnceWith(database);
    expect(searchIndexFuzzy).toHaveBeenCalledExactlyOnceWith('alien', { limit: 10 });
  });
});
