import { fromPromise, NotFound } from '@movies/api/effect-errors';
import 'server-only';
import { selectWatchProviders } from '@movies/api/preferences';
import type { SystemListService } from '@movies/api/router';
import { fulfilledValues } from '@movies/api/settled';
import { parseWatchProviderFilter, type SystemListToggleInput } from '@movies/api/system-lists';
import type { TmdbFetch } from '@movies/api/tmdb-fetch';
import { ITEMS_PER_PAGE } from '@movies/config/constants';
import { createListItemOrderingStore, ListItemNotFoundError } from '@movies/db/list-item-order';
import { createSystemListStore } from '@movies/db/system-lists';
import { ensureTitleAvailability } from '@movies/db/title-availability';
import { syncTitle } from '@movies/db/title-sync';
import { createUserPreferenceStore } from '@movies/db/user-preferences';
import { requireDatabase, type Database } from '@movies/services/database';
import { hydrateListCard } from '@movies/services/list-card';
import { createTitleSource } from '@movies/services/title-source';
import { readWatchProviders, toProviderChoices } from '@movies/services/watch-provider-options';
import { Effect } from 'effect';

import { createTmdbReader } from './tmdb-reader';

const unavailable = requireDatabase('System lists');

/** Same account rows, ordering locks and title cache as web; no Next action imports. */
export function createSystemListService(
  database: Database | undefined,
  fetchTmdb: TmdbFetch,
  reportSyncError: (error: unknown, input: SystemListToggleInput) => void,
): SystemListService {
  if (!database) {
    return {
      options: unavailable,
      page: unavailable,
      memberships: unavailable,
      toggle: unavailable,
      move: unavailable,
    };
  }
  const tmdb = createTmdbReader(fetchTmdb);
  const store = createSystemListStore(database);
  const order = createListItemOrderingStore(database);
  const source = createTitleSource(fetchTmdb);
  const preferences = createUserPreferenceStore(database);

  return {
    options: Effect.fn('SystemLists.options')(function* (userId, input) {
      const [records, saved] = yield* Effect.all(
        [
          readWatchProviders(tmdb, 'movie', input.region),
          fromPromise(() => preferences.readProviders(userId)),
        ],
        { concurrency: 'unbounded' },
      );
      return toProviderChoices(selectWatchProviders(records, saved));
    }),
    page: Effect.fn('SystemLists.page')(function* (userId, input) {
      const filter = parseWatchProviderFilter(input.providerIds, input.region);
      const [rows, movie, tv] = yield* Effect.all(
        [
          fromPromise(() =>
            store.pageRows(
              userId,
              input.listType,
              input.resourceType,
              input.page,
              filter,
              (scope) => ensureTitleAvailability(database, source, scope),
            ),
          ),
          fromPromise(() => store.countItems(userId, input.listType, 'movie')),
          fromPromise(() => store.countItems(userId, input.listType, 'tv')),
        ],
        { concurrency: 'unbounded' },
      );
      const items = yield* fulfilledValues(rows.items, (row) =>
        hydrateListCard(tmdb, row, input.resourceType),
      );
      return {
        ...rows,
        itemsPerPage: ITEMS_PER_PAGE,
        items,
        counts: { movie, tv },
        unavailableItems: rows.items.length - items.length,
      };
    }),
    memberships: Effect.fn('SystemLists.memberships')(function* (userId, input) {
      const [inWatchlist, watched] = yield* Effect.all(
        [
          fromPromise(() =>
            store.membership(userId, 'watchlist', input.resourceId, input.resourceType),
          ),
          fromPromise(() =>
            store.membership(userId, 'watched', input.resourceId, input.resourceType),
          ),
        ],
        { concurrency: 'unbounded' },
      );
      return { inWatchlist, watched };
    }),
    toggle: Effect.fn('SystemLists.toggle')(function* (userId, input) {
      const action = yield* fromPromise(() =>
        store.toggleSystemListRow(userId, input.listType, input.resourceId, input.resourceType),
      );
      if (action === 'added') {
        // The list write succeeded; provider reads retry unknown availability and cron repairs it.
        yield* fromPromise(() =>
          syncTitle(database, source, {
            mediaType: input.resourceType,
            tmdbId: input.resourceId,
          }),
        ).pipe(Effect.catch(({ cause }) => Effect.sync(() => reportSyncError(cause, input))));
      }
      return { action };
    }),
    move(userId, input) {
      return fromPromise(() => order.move(userId, input)).pipe(
        Effect.mapError((error) =>
          error.cause instanceof ListItemNotFoundError ? new NotFound() : error,
        ),
        Effect.as({ success: true }),
      );
    },
  };
}
