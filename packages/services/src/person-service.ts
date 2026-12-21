import { Person } from '@movies/api/effect-services';
import 'server-only';
import type { PersonService } from '@movies/api/effect-services';
import { personCreditFields, sortPersonTitles } from '@movies/api/person-filmography';
import { publicWebUrl, toMediaCard, tmdbImageUrl } from '@movies/services/media-card';
import {
  personDetailsSchema,
  searchedMovieSchema,
  searchedTvSchema,
} from '@movies/services/tmdb-search-model';
import { Effect, Layer } from 'effect';
import { z } from 'zod';

import { personMetadata } from './person-metadata-service';
import { Tmdb, mapTmdbNotFound } from './tmdb-reader';

const IMDB_PERSON_ID = /^nm\d+$/;

function imdbPersonUrl(imdbId: string | null | undefined) {
  if (!imdbId || !IMDB_PERSON_ID.test(imdbId)) {
    return null;
  }
  return `https://www.imdb.com/name/${imdbId}/`;
}

export const personLayer = Layer.effect(
  Person,
  Effect.gen(function* () {
    const tmdb = yield* Tmdb;
    return {
      ...(yield* personMetadata),
      details: Effect.fn('Person.details')(function* ({ id }) {
        const person = yield* tmdb
          .read(personDetailsSchema, '/person/' + id)
          .pipe(Effect.mapError(mapTmdbNotFound));
        return {
          id: person.id,
          name: person.name,
          biography: person.biography,
          profileUrl: tmdbImageUrl(person.profile_path, 'w500'),
          birthday: person.birthday,
          deathday: person.deathday,
          birthplace: person.place_of_birth,
          department: person.known_for_department,
          aliases: person.also_known_as,
          popularity: person.popularity,
          homepage: publicWebUrl(person.homepage),
          imdbUrl: imdbPersonUrl(person.imdb_id),
        };
      }),
      credits: Effect.fn('Person.credits')(function* ({ id, type }) {
        // Credit entries carry no media_type; validate against the requested endpoint.
        const fields = {
          character: z.string().optional(),
          order: z.number().int().nonnegative().optional(),
          episode_count: z.number().int().nonnegative().optional(),
        };
        const schema =
          type === 'movie' ? searchedMovieSchema.extend(fields) : searchedTvSchema.extend(fields);
        const data = yield* tmdb.read(
          z.object({ cast: z.array(schema) }),
          '/person/' + id + '/' + type + '_credits',
        );
        return sortPersonTitles(
          data.cast.map((item) => ({
            ...personCreditFields(item, type),
            ...toMediaCard(item, type),
            genreIds: item.genre_ids,
            voteCount: item.vote_count,
            popularity: item.popularity,
          })),
        );
      }),
    } satisfies PersonService;
  }),
);
