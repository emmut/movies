import 'server-only';
import {
  movieMetadataSchema,
  tvMetadataSchema,
  movieCreditMetadataSchema,
  tvCreditMetadataSchema,
  aggregateCreditMetadataSchema,
  availabilitySchema,
  externalIdsSchema,
  type CatalogMetadataService,
} from '@movies/api/metadata';
import { Effect } from 'effect';

import { resourceReader } from './resource-reader';
import { Tmdb } from './tmdb-reader';

/** Fixed resource operations only; callers cannot choose upstream paths. */
export const catalogMetadata = Effect.gen(function* () {
  const resource = resourceReader(yield* Tmdb);
  return {
    movieDetails({ id }) {
      return resource(`/movie/${id}`, movieMetadataSchema, id);
    },
    tvDetails({ id }) {
      return resource(`/tv/${id}`, tvMetadataSchema, id);
    },
    movieCredits({ id }) {
      return resource(`/movie/${id}/credits`, movieCreditMetadataSchema, id);
    },
    tvCredits({ id }) {
      return resource(`/tv/${id}/credits`, tvCreditMetadataSchema, id);
    },
    aggregateCredits({ id }) {
      return resource(`/tv/${id}/aggregate_credits`, aggregateCreditMetadataSchema, id);
    },
    availability({ id, type }) {
      return resource(`/${type}/${id}/watch/providers`, availabilitySchema, id);
    },
    externalIds({ id, type }) {
      return resource(`/${type}/${id}/external_ids`, externalIdsSchema, id);
    },
  } satisfies CatalogMetadataService;
});
