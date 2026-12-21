import 'server-only';
import 'varlock/auto-load';
import { getConnInfo } from '@hono/node-server/conninfo';
import { loadNetworkCatalog } from '@movies/api/network-catalog';
import { createTmdbFetch } from '@movies/api/tmdb-fetch';
import { Database } from '@movies/services/database';
import { NetworkCatalog } from '@movies/services/discovery-facets';
import { productServices } from '@movies/services/product-services';
import { Tmdb } from '@movies/services/tmdb-reader';
import { readWikidataClaims, Wikidata } from '@movies/services/watch-links-service';
import { createApp } from '@server/app';
import { ServerAuth } from '@server/auth';
import { authClientIp } from '@server/auth-client-ip';
import { createCacheInvalidator } from '@server/cache-invalidation';
import { ENV } from '@server/env';
import { createLogger, createRequestLogger, effectLoggerLayer } from '@server/logger';
import { cachePublicRead } from '@server/public-cache';
import { serveApi } from '@server/serve-api';
import { Layer, ManagedRuntime } from 'effect';

const TMDB_CACHE_MS = 60_000;
const DAILY_CACHE_MS = 86_400_000;

const fetchTmdb = cachePublicRead(
  createTmdbFetch(ENV.MOVIE_DB_ACCESS_TOKEN, ENV.TMDB_API_URL_OVERRIDE),
  TMDB_CACHE_MS,
);
const logger = createLogger(ENV.LOG_LEVEL, ENV.NODE_ENV === 'development');

/** Configured origin without a trailing slash; production without one allows no origin. */
function resolveCorsOrigin() {
  if (ENV.CORS_ORIGIN !== undefined) {
    return ENV.CORS_ORIGIN.replace(/\/$/, '');
  }
  if (ENV.NODE_ENV === 'production') {
    return '';
  }
  return undefined;
}

function configureCacheInvalidation() {
  const { WEB_URL, AUTH_PROXY_SECRET } = ENV;
  if (!WEB_URL || !AUTH_PROXY_SECRET) {
    return undefined;
  }
  return createCacheInvalidator(WEB_URL, AUTH_PROXY_SECRET, {
    onError(error, event) {
      logger.error(
        { err: error, event },
        'Could not invalidate web caches after a committed mutation',
      );
    },
  });
}

const onMutation = configureCacheInvalidation();
const runtime = ManagedRuntime.make(
  Layer.mergeAll(productServices, ServerAuth.layer).pipe(
    Layer.provide(
      Layer.mergeAll(
        Database.layer(ENV.DATABASE_URL, ENV.DB_POOL_MAX, (message) => {
          logger.warn({ detail: message }, 'Idle database connection lost');
        }),
        Tmdb.layer(fetchTmdb),
        Wikidata.layer(cachePublicRead(readWikidataClaims, DAILY_CACHE_MS)),
        NetworkCatalog.layer(cachePublicRead(loadNetworkCatalog, DAILY_CACHE_MS, 1)),
      ),
    ),
    Layer.provideMerge(effectLoggerLayer(logger)),
  ),
);

try {
  const { auth } = await runtime.runPromise(ServerAuth);
  const app = createApp(runtime, {
    origin: resolveCorsOrigin(),
    middleware: [createRequestLogger(logger)],
    auth,
    authProxySecret: ENV.AUTH_PROXY_SECRET,
    clientIp(context) {
      return authClientIp(
        ENV.AUTH_IP_SOURCE,
        context.req.raw.headers,
        getConnInfo(context).remote.address,
      );
    },
    onMutation,
  });
  const server = await serveApi(app.fetch, ENV.PORT);
  let stopping = false;
  function shutdown() {
    if (stopping) {
      return;
    }
    stopping = true;
    void server
      .close()
      .finally(() => runtime.dispose())
      .catch((error) => {
        logger.error({ err: error }, 'Could not shut down the API');
        process.exitCode = 1;
      })
      .finally(() => {
        process.off('SIGINT', shutdown);
        process.off('SIGTERM', shutdown);
      });
  }
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
} catch (error) {
  await runtime.dispose();
  throw error;
}
