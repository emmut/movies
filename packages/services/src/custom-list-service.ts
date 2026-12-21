import 'server-only';
import type { CustomListService } from '@movies/api/custom-lists';
import { Conflict, fromPromise, NotFound, OperationError } from '@movies/api/effect-errors';
import { CustomLists } from '@movies/api/effect-services';
import { fulfilledValues } from '@movies/api/settled';
import { parseWatchProviderFilter } from '@movies/api/system-lists';
import { ITEMS_PER_PAGE, LISTS_PER_PAGE } from '@movies/config/constants';
import {
  createCustomListStore,
  CustomListNotFoundError,
  CustomListConflictError,
} from '@movies/db/custom-lists';
import { createListItemOrderingStore, ListItemNotFoundError } from '@movies/db/list-item-order';
import { ensureTitleAvailability } from '@movies/db/title-availability';
import { syncTitle } from '@movies/db/title-sync';
import { Database, requireDatabase } from '@movies/services/database';
import { hydrateListCard } from '@movies/services/list-card';
import { tmdbImageUrl } from '@movies/services/media-card';
import { TmdbTitleSource } from '@movies/services/title-source';
import { personDetailsSchema } from '@movies/services/tmdb-search-model';
import { Effect, Layer } from 'effect';

import { Tmdb } from './tmdb-reader';

type Dated = { createdAt: Date; updatedAt: Date };

function serializeDates<T extends Dated>(
  row: T,
): Omit<T, keyof Dated> & { createdAt: string; updatedAt: string } {
  return { ...row, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() };
}

function listOperation<T>(operation: () => Promise<T>) {
  return Effect.tryPromise({
    try: operation,
    catch(error) {
      if (error instanceof CustomListNotFoundError || error instanceof ListItemNotFoundError) {
        return new NotFound();
      }
      if (error instanceof CustomListConflictError) {
        return new Conflict();
      }
      return new OperationError({ cause: error });
    },
  });
}

export const customListsLayer = Layer.effect(
  CustomLists,
  Effect.gen(function* () {
    const tmdb = yield* Tmdb;
    const { db: database } = yield* Database;
    if (!database) {
      const unavailable = requireDatabase('Custom lists');
      return {
        index: unavailable,
        details: unavailable,
        create: unavailable,
        update: unavailable,
        delete: unavailable,
        add: unavailable,
        remove: unavailable,
        status: unavailable,
        move: unavailable,
        moveItem: unavailable,
      } satisfies CustomListService;
    }
    const source = yield* TmdbTitleSource;
    const store = createCustomListStore(database, (scope) =>
      ensureTitleAvailability(database, source, scope),
    );
    const order = createListItemOrderingStore(database);

    const hydrate = Effect.fnUntraced(function* (row: {
      id: string;
      resourceId: number;
      resourceType: string;
    }) {
      if (row.resourceType === 'person') {
        const person = yield* tmdb.read(personDetailsSchema, '/person/' + row.resourceId);
        if (person.id !== row.resourceId) {
          return yield* new OperationError({ cause: new Error('Unexpected person identifier') });
        }
        return {
          type: 'person' as const,
          id: person.id,
          title: person.name,
          posterUrl: tmdbImageUrl(person.profile_path, 'w500'),
          listItemId: row.id,
        };
      }
      if (row.resourceType !== 'movie' && row.resourceType !== 'tv') {
        return yield* new OperationError({ cause: new Error('Unsupported list resource') });
      }
      return yield* hydrateListCard(tmdb, row, row.resourceType);
    });

    return {
      index: Effect.fn('CustomLists.index')(function* (userId, input) {
        const page = yield* fromPromise(() => store.index(userId, input.page));
        return { ...page, itemsPerPage: LISTS_PER_PAGE, lists: page.lists.map(serializeDates) };
      }),
      details: Effect.fn('CustomLists.details')(function* (userId, input) {
        const rows = yield* listOperation(() =>
          store.pageRows(
            userId,
            input.listId,
            input.page,
            parseWatchProviderFilter(input.providerIds, input.region),
          ),
        );
        const items = yield* fulfilledValues(rows.items, hydrate);
        return {
          ...serializeDates(rows),
          itemsPerPage: ITEMS_PER_PAGE,
          items,
          unavailableItems: rows.items.length - items.length,
        };
      }),
      create(userId, input) {
        return fromPromise(() => store.create(userId, input.name, input.description, input.emoji));
      },
      update(userId, input) {
        return listOperation(() =>
          store.update(userId, input.listId, input.name, input.description, input.emoji),
        ).pipe(Effect.as({ success: true }));
      },
      delete(userId, input) {
        return listOperation(() => store.delete(userId, input.listId)).pipe(
          Effect.as({ success: true }),
        );
      },
      add: Effect.fn('CustomLists.add')(function* (userId, input) {
        yield* listOperation(() =>
          store.add(userId, input.listId, input.resourceId, input.resourceType),
        );
        const { resourceType, resourceId } = input;
        if (resourceType !== 'person') {
          yield* fromPromise(() =>
            syncTitle(database, source, {
              mediaType: resourceType,
              tmdbId: resourceId,
            }),
          ).pipe(
            Effect.catch(({ cause }) =>
              Effect.logError('Could not sync custom-list title').pipe(
                Effect.annotateLogs({ err: cause, resourceType, resourceId }),
              ),
            ),
          );
        }
        return { success: true };
      }),
      remove(userId, input) {
        return listOperation(() =>
          store.remove(userId, input.listId, input.resourceId, input.resourceType),
        ).pipe(Effect.as({ success: true }));
      },
      status(userId, input) {
        return fromPromise(() => store.status(userId, input.resourceId, input.resourceType)).pipe(
          Effect.map((rows) => rows.map(serializeDates)),
        );
      },
      move(userId, input) {
        return listOperation(() => store.move(userId, input.listId, input.position)).pipe(
          Effect.as({ success: true }),
        );
      },
      moveItem(userId, input) {
        return listOperation(() => order.move(userId, { ...input, listType: 'custom' })).pipe(
          Effect.as({ success: true }),
        );
      },
    } satisfies CustomListService;
  }),
);
