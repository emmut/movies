import { Database, requireDatabase } from '@movies/services/database';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Effect, ManagedRuntime } from 'effect';
import { describe, expect, it, vi } from 'vite-plus/test';

vi.mock('drizzle-orm/node-postgres', () => ({ drizzle: vi.fn() }));

describe('requireDatabase', () => {
  it('rejects with the feature that needs a database', async () => {
    await expect(Effect.runPromise(requireDatabase('System lists')())).rejects.toThrow(
      'System lists require DATABASE_URL',
    );
  });
});

describe('API database pool', () => {
  it('is absent without a URL so TMDB-backed reads keep working', () => {
    expect(Effect.runSync(Database.pipe(Effect.provide(Database.layer()))).db).toBeUndefined();
    expect(drizzle).not.toHaveBeenCalled();
  });

  it('shares and closes one bounded pool with the application runtime', async () => {
    const pool = { on: vi.fn(), end: vi.fn().mockResolvedValue(undefined) };
    const database = { $client: pool };
    const reportIdleError = vi.fn();
    vi.mocked(drizzle).mockReturnValue(database as never);
    const runtime = ManagedRuntime.make(
      Database.layer('postgres://localhost/movies', 4, reportIdleError),
    );

    try {
      const first = await runtime.runPromise(Database);
      const second = await runtime.runPromise(Database);
      expect(first.db).toBe(database);
      expect(second.db).toBe(database);
      expect(drizzle).toHaveBeenCalledExactlyOnceWith({
        connection: {
          connectionString: 'postgres://localhost/movies',
          max: 4,
          min: 1,
          keepAlive: true,
          idleTimeoutMillis: 300000,
          connectionTimeoutMillis: 60000,
        },
      });
      const [event, listener] = pool.on.mock.calls[0];
      expect(event).toBe('error');
      listener(new Error('idle socket disconnected'));
      expect(reportIdleError).toHaveBeenCalledExactlyOnceWith('idle socket disconnected');
      expect(pool.end).not.toHaveBeenCalled();
    } finally {
      await runtime.dispose();
    }
    expect(pool.end).toHaveBeenCalledOnce();
  });
});
