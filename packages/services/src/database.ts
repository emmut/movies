import 'server-only';
import { OperationError } from '@movies/api/effect-errors';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Effect } from 'effect';

export type Database = NodePgDatabase;

/**
 * One bounded pool per API instance, shared by every database-backed service.
 * Without a URL the API still serves TMDB-backed reads.
 */
export function createDatabase(databaseUrl?: string, poolMax = 3): Database | undefined {
  if (!databaseUrl) {
    return undefined;
  }
  return drizzle({
    connection: {
      connectionString: databaseUrl,
      max: poolMax,
      min: 1,
      keepAlive: true,
      idleTimeoutMillis: 5 * 60_000,
      connectionTimeoutMillis: 60_000,
    },
  });
}

/** Stub for a database-backed service method when the API runs without a database. */
export function requireDatabase(feature: string) {
  return function unavailable() {
    return Effect.fail(new OperationError({ cause: new Error(feature + ' require DATABASE_URL') }));
  };
}
