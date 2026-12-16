import { gzipSync } from 'node:zlib';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

const mocks = vi.hoisted(() => ({
  connect: vi.fn(),
  upsert: vi.fn(),
  prune: vi.fn(),
  end: vi.fn(),
}));
const databaseUrl = 'postgres://localhost/movies';
const db = { $client: { end: mocks.end } };
const dataset = 'tconst\taverageRating\tnumVotes\ntt1234567\t7.5\t42\n';

vi.mock('./cron-db', () => ({ connectForCron: mocks.connect }));
vi.mock('./env', () => ({ env: { DATABASE_URL: databaseUrl } }));
vi.mock('@movies/db/imdb-ingest', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@movies/db/imdb-ingest')>()),
  upsertRatingsBatch: mocks.upsert,
  deleteStaleRatings: mocks.prune,
}));

let previousExitCode: typeof process.exitCode;

beforeEach(() => {
  previousExitCode = process.exitCode;
  vi.resetModules();
  vi.resetAllMocks();
  mocks.connect.mockResolvedValue(db);
  mocks.end.mockResolvedValue(undefined);
  mocks.upsert.mockResolvedValue(undefined);
  mocks.prune.mockResolvedValue(0);
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation(() => Promise.resolve(new Response(gzipSync(dataset)))),
  );
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  process.exitCode = previousExitCode;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('IMDb cron ingestion', () => {
  it('waits for the database before downloading the dataset and closes the pool after ingestion', async () => {
    const ready = Promise.withResolvers<typeof db>();
    mocks.connect.mockReturnValueOnce(ready.promise);

    await import('./ingest-imdb-ratings');
    expect(mocks.connect).toHaveBeenCalledWith(databaseUrl, 1);
    expect(fetch).not.toHaveBeenCalled();
    ready.resolve(db);

    await vi.waitFor(() => expect(mocks.end).toHaveBeenCalledOnce());
    expect(mocks.upsert).toHaveBeenCalledWith(db, [
      { imdbId: 'tt1234567', rating: '7.5', numVotes: 42 },
    ]);
    expect(mocks.prune).toHaveBeenCalledWith(db);
  });

  it('does not download the dataset if the database never wakes up', async () => {
    mocks.connect.mockRejectedValueOnce(new Error('database unavailable'));

    await import('./ingest-imdb-ratings');
    await vi.waitFor(() => expect(process.exitCode).toBe(1));
    expect(fetch).not.toHaveBeenCalled();
    expect(mocks.prune).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledWith('❌ Error:', 'database unavailable');
  });

  it('reports the underlying insert failure and closes the pool without pruning', async () => {
    mocks.upsert.mockRejectedValueOnce(
      new Error('Failed query: insert into imdb_ratings...', {
        cause: new Error('connection terminated during query'),
      }),
    );

    await import('./ingest-imdb-ratings');
    await vi.waitFor(() => expect(process.exitCode).toBe(1));
    expect(mocks.end).toHaveBeenCalledOnce();
    expect(mocks.prune).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledWith('❌ Error:', 'connection terminated during query');
  });
});
