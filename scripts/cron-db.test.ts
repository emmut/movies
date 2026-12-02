import { Pool } from 'pg';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { connectForCron } from './cron-db';

const databaseUrl = 'postgres://localhost/movies';
const idleError = Object.assign(new Error('terminating connection due to administrator command'), {
  code: '57P01',
});

beforeEach(() => {
  // Keep the real Drizzle database and pg Pool, replacing only network queries.
  vi.spyOn(Pool.prototype, 'query').mockResolvedValue({ rows: [] } as never);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('cron database pool', () => {
  it('handles an idle disconnect after startup and allows subsequent queries', async () => {
    const db = await connectForCron(databaseUrl, 4);
    try {
      // pg removes the broken idle connection before emitting this pool event.
      // Include a client argument to ensure logging never dumps client internals.
      expect(() => db.$client.emit('error', idleError, { secretKey: 'private' })).not.toThrow();
      expect(console.warn).toHaveBeenCalledWith(
        '⚠️ Idle database connection lost: terminating connection due to administrator command',
      );
      await expect(db.execute('select 1')).resolves.toBeDefined();
      expect(Pool.prototype.query).toHaveBeenCalledTimes(2);
    } finally {
      await db.$client.end();
    }
  });

  it('registers the error listener before the readiness query starts', async () => {
    vi.mocked(Pool.prototype.query).mockImplementationOnce(function (this: Pool) {
      this.emit('error', idleError);
      return Promise.resolve({ rows: [] }) as never;
    });

    const db = await connectForCron(databaseUrl, 1);
    try {
      expect(console.warn).toHaveBeenCalledWith(
        '⚠️ Idle database connection lost: terminating connection due to administrator command',
      );
    } finally {
      await db.$client.end();
    }
  });

  it('still rejects failed queries so the job can report a failure', async () => {
    const db = await connectForCron(databaseUrl, 1);
    const queryError = new Error('connection terminated during query');
    vi.mocked(Pool.prototype.query).mockRejectedValueOnce(queryError as never);

    try {
      await expect(db.execute('select 1')).rejects.toMatchObject({ cause: queryError });
    } finally {
      await db.$client.end();
    }
  });
});
