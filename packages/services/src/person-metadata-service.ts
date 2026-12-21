import 'server-only';
import {
  personMetadataSchema,
  personMovieCreditsSchema,
  personTvCreditsSchema,
  type PersonMetadataService,
} from '@movies/api/metadata';
import { Effect } from 'effect';

import { resourceReader } from './resource-reader';
import { Tmdb } from './tmdb-reader';

export const personMetadata = Effect.gen(function* () {
  const resource = resourceReader(yield* Tmdb);
  return {
    profile({ id }) {
      return resource(`/person/${id}`, personMetadataSchema, id);
    },
    movieCredits({ id }) {
      return resource(`/person/${id}/movie_credits`, personMovieCreditsSchema, id);
    },
    tvCredits({ id }) {
      return resource(`/person/${id}/tv_credits`, personTvCreditsSchema, id);
    },
  } satisfies PersonMetadataService;
});
