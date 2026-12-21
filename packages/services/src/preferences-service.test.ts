import { Preferences } from '@movies/api/effect-services';
import type { TmdbFetch } from '@movies/api/tmdb-fetch';
import { createUserPreferenceStore } from '@movies/db/user-preferences';
import { Database } from '@movies/services/database';
import { preferencesLayer } from '@movies/services/preferences-service';
import { tmdbFixture } from '@movies/services/test-layers';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Effect, Layer } from 'effect';
import { describe, expect, it, vi } from 'vite-plus/test';

function preferencesFixture(db: NodePgDatabase | undefined, fetcher: TmdbFetch) {
  return tmdbFixture(
    Preferences.pipe(
      Effect.provide(preferencesLayer.pipe(Layer.provide(Layer.succeed(Database, { db })))),
    ),
    fetcher,
  );
}

vi.mock('@movies/db/user-preferences', () => ({ createUserPreferenceStore: vi.fn() }));

describe('account preferences service', () => {
  it('fails clearly instead of inventing a region when no database is configured', async () => {
    const service = preferencesFixture(undefined, vi.fn());
    await expect(Effect.runPromise(service.region('user-1'))).rejects.toThrow('DATABASE_URL');
    await expect(Effect.runPromise(service.setRegion('user-1', { region: 'US' }))).rejects.toThrow(
      'DATABASE_URL',
    );
    await expect(Effect.runPromise(service.providers('user-1'))).rejects.toThrow('DATABASE_URL');
    await expect(
      Effect.runPromise(service.setProviders('user-1', { providerIds: [] })),
    ).rejects.toThrow('DATABASE_URL');
  });
  it('reads and writes the verified user through the shared store', async () => {
    const database = {} as NodePgDatabase;
    const store = {
      readRegion: vi.fn().mockResolvedValue('NO'),
      writeRegion: vi.fn().mockResolvedValue('US'),
      readProviders: vi.fn().mockResolvedValue([8]),
      writeProviders: vi.fn().mockResolvedValue([8, 9]),
    };
    vi.mocked(createUserPreferenceStore).mockReturnValue(store);
    const service = preferencesFixture(database, vi.fn());
    expect(createUserPreferenceStore).toHaveBeenCalledWith(database);
    expect(await Effect.runPromise(service.region('user-1'))).toEqual({ region: 'NO' });
    expect(store.readRegion).toHaveBeenCalledWith('user-1');
    expect(await Effect.runPromise(service.setRegion('user-1', { region: 'US' }))).toEqual({
      region: 'US',
    });
    expect(store.writeRegion).toHaveBeenCalledWith('user-1', 'US');
    expect(await Effect.runPromise(service.providers('user-1'))).toEqual({ providerIds: [8] });
    expect(store.readProviders).toHaveBeenCalledWith('user-1');
    expect(
      await Effect.runPromise(service.setProviders('user-1', { providerIds: [8, 9] })),
    ).toEqual({
      providerIds: [8, 9],
    });
    expect(store.writeProviders).toHaveBeenCalledWith('user-1', [8, 9]);
  });
});

it('loads all movie provider choices for Settings in upstream order, including absent logos', async () => {
  const fetcher = vi.fn().mockResolvedValue({
    results: [
      { provider_id: 9, provider_name: 'Second', logo_path: null, display_priority: 100 },
      { provider_id: 8, provider_name: 'Netflix', logo_path: '/logo.png', display_priority: 1 },
    ],
  });
  const service = preferencesFixture(undefined, fetcher);
  expect(await Effect.runPromise(service.providerOptions({ region: 'NO' }))).toEqual([
    { id: 9, name: 'Second', logoUrl: null },
    { id: 8, name: 'Netflix', logoUrl: 'https://image.tmdb.org/t/p/w92/logo.png' },
  ]);
  expect(fetcher).toHaveBeenCalledWith('/watch/providers/movie', {
    searchParams: { watch_region: 'NO' },
  });
});
it('rejects malformed provider choices and exposes upstream failures for retry', async () => {
  const fetcher = vi.fn().mockResolvedValue({ results: [{ provider_id: -1 }] });
  const service = preferencesFixture(undefined, fetcher);
  await expect(Effect.runPromise(service.providerOptions({ region: 'SE' }))).rejects.toThrow();
  fetcher.mockRejectedValue(new Error('offline'));
  await expect(Effect.runPromise(service.providerOptions({ region: 'SE' }))).rejects.toThrow(
    'offline',
  );
});
