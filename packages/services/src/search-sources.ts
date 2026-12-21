import 'server-only';
import type { SearchSources } from '@movies/api/search-engine';
import { createSearchHydrator } from '@movies/api/search-hydration';
import type { TmdbFetch } from '@movies/api/tmdb-fetch';
import {
  searchedMovieSchema,
  searchedTvSchema,
  searchedPersonSchema,
  searchedMultiSchema,
  tmdbSearchPageSchema,
  movieDetailsSchema,
  tvDetailsSchema,
  personDetailsSchema,
} from '@movies/services/tmdb-search-model';
import { Effect } from 'effect';

import { createTmdbReader } from './tmdb-reader';

const moviePage = tmdbSearchPageSchema(searchedMovieSchema);
const tvPage = tmdbSearchPageSchema(searchedTvSchema);
const personPage = tmdbSearchPageSchema(searchedPersonSchema);
const multiPage = tmdbSearchPageSchema(searchedMultiSchema);

function unchanged<T>(value: T) {
  return value;
}

export function createSearchSources(
  fetchTmdb: TmdbFetch,
  fuzzy: SearchSources['fuzzy'],
): SearchSources {
  const tmdb = createTmdbReader(fetchTmdb);
  const hydrator = createSearchHydrator({
    movie: (id) => tmdb.read(movieDetailsSchema, '/movie/' + id),
    tv: (id) => tmdb.read(tvDetailsSchema, '/tv/' + id),
    person: (id) => tmdb.read(personDetailsSchema, '/person/' + id),
  });
  return {
    movies: Effect.fnUntraced(function* (query, page, year) {
      const data = yield* tmdb.read(moviePage, '/search/movie', {
        searchParams: {
          query,
          page,
          include_adult: 'false',
          include_video: 'false',
          primary_release_year: year,
        },
      });
      return {
        movies: data.results,
        totalPages: data.total_pages,
        totalResults: data.total_results,
      };
    }),
    tv: Effect.fnUntraced(function* (query, page, year) {
      const data = yield* tmdb.read(tvPage, '/search/tv', {
        searchParams: { query, page, include_adult: 'false', first_air_date_year: year },
      });
      return {
        tvShows: data.results,
        totalPages: data.total_pages,
        totalResults: data.total_results,
      };
    }),
    persons: Effect.fnUntraced(function* (query, page) {
      const data = yield* tmdb.read(personPage, '/search/person', {
        searchParams: { query, page, include_adult: 'false' },
      });
      return {
        persons: data.results,
        totalPages: data.total_pages,
        totalResults: data.total_results,
      };
    }),
    multi: Effect.fnUntraced(function* (query, page) {
      const data = yield* tmdb.read(multiPage, '/search/multi', {
        searchParams: { query, page, include_adult: 'false' },
      });
      return { results: data.results, totalPages: data.total_pages };
    }),
    fuzzy,
    hydrate: hydrator.hydrateSearchIndexHits,
    poster: unchanged,
    profile: unchanged,
  };
}
