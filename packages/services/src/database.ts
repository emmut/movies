import 'server-only';
import { OperationError } from '@movies/api/effect-errors';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Context, Effect, Layer } from 'effect';

export class Database extends Context.Service<Database, { db: NodePgDatabase | undefined }>()(
  '@movies/services/Database',
) {
  /** Share one pool with all database-backed services for the lifetime of the runtime. */
  static layer(
    databaseUrl?: string,
    poolMax = 3,
    onIdleError: (message: string) => void = console.error,
  ) {
    if (!databaseUrl) {
      return Layer.succeed(Database, { db: undefined });
    }
    const connect = Effect.sync(() => {
      const db = drizzle({
        connection: {
          connectionString: databaseUrl,
          max: poolMax,
          min: 1,
          keepAlive: true,
          idleTimeoutMillis: 5 * 60_000,
          connectionTimeoutMillis: 60_000,
        },
      });
      // pg has removed the unusable idle client before emitting the error.
      db.$client.on('error', (error) => onIdleError(error.message));
      return db;
    });
    const connection = Effect.acquireRelease(connect, (db) =>
      Effect.promise(() => db.$client.end()),
    );
    return Layer.effect(
      Database,
      Effect.map(connection, (db) => ({ db })),
    );
  }
}

/** Stub for a database-backed service method when the API runs without a database. */
export function requireDatabase(feature: string) {
  return function unavailable() {
    return Effect.fail(new OperationError({ cause: new Error(feature + ' require DATABASE_URL') }));
  };
}
