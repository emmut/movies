import { Effect } from 'effect';

import type { OperationError } from './effect-errors';
import { parseSearchQuery, type ParsedSearchQuery } from './parse-search-query';
import type { SearchIndexHit, SearchIndexOptions } from './search-index-model';
import { rankByTitleMatch, type RankableResult } from './search-rank';
import type { Movie, MultiSearchResponse, MultiSearchResult } from './tmdb-types/movie';
import type { SearchedPerson } from './tmdb-types/person';
import type { TvShow } from './tmdb-types/tv-show';

export type SearchMoviesResult = {
  movies: Movie[];
  totalPages: number;
};

export type SearchTvShowsResult = {
  tvShows: TvShow[];
  totalPages: number;
};

export type SearchPersonsResult = {
  persons: SearchedPerson[];
  totalPages: number;
};

export type SearchMultiResult = {
  results: MultiSearchResponse['results'];
  totalPages: number;
};

export type SearchSources = {
  movies(
    query: string,
    page: string,
    year?: number,
  ): Effect.Effect<{ movies: Movie[]; totalPages: number; totalResults: number }, OperationError>;
  tv(
    query: string,
    page: string,
    year?: number,
  ): Effect.Effect<{ tvShows: TvShow[]; totalPages: number; totalResults: number }, OperationError>;
  persons(
    query: string,
    page: string,
  ): Effect.Effect<
    { persons: SearchedPerson[]; totalPages: number; totalResults: number },
    OperationError
  >;
  multi(query: string, page: string): Effect.Effect<SearchMultiResult, OperationError>;
  fuzzy(
    query: string,
    options: SearchIndexOptions,
  ): Effect.Effect<SearchIndexHit[], OperationError>;
  hydrate(hits: SearchIndexHit[]): Effect.Effect<MultiSearchResult[], OperationError>;
  poster<T extends { poster_path: string | null }>(item: T): T;
  profile<T extends { profile_path: string | null }>(item: T): T;
};

export function createSearchEngine(sources: SearchSources) {
  const {
    movies: fetchMoviesBySearchQuery,
    tv: fetchTvShowsBySearchQuery,
    persons: fetchPersonsBySearchQuery,
    multi: fetchMultiSearchQuery,
    fuzzy: searchIndexFuzzy,
    hydrate: hydrateSearchIndexHits,
    poster: addPosterImageUrls,
    profile: addProfileImageUrls,
  } = sources;
  function hasQueryFilters(parsed: ParsedSearchQuery) {
    return parsed.year !== undefined || parsed.mediaType !== undefined;
  }

  // The index yields one ranked page; more than this and the tail is noise.
  const INDEX_PAGE_LIMIT = 10;
  const SUGGESTION_LIMIT = 8;
  // Each index-only hit costs a details fetch. When TMDB already has a page,
  // only the strongest few candidates it missed are worth that latency.
  const HYDRATION_CAP = 3;
  // Standard reciprocal-rank-fusion constant: dampens the gap between top ranks.
  const RRF_K = 60;

  type FuzzyMediaType = 'movie' | 'tv' | 'person';

  /**
   * Fuzzy-matches the local trigram index (see `search_index`) for queries
   * TMDB's literal search cannot answer: typos, partial words, swapped word
   * order. Only on the first page, since it yields one ranked page. The index
   * is a convenience layer, so a failure (an empty preview database, an
   * outage) degrades to no extra results rather than failing the search.
   */
  function fuzzyHits(title: string, page: string, limit: number, mediaType?: FuzzyMediaType) {
    if (page !== '1') {
      return Effect.succeed([]);
    }
    return searchIndexFuzzy(title, { mediaType, limit }).pipe(
      Effect.catch((error) =>
        Effect.sync(() => {
          console.error('Fuzzy search index unavailable; skipping:', error.cause);
          return [];
        }),
      ),
    );
  }

  function withImageUrls(result: MultiSearchResponse['results'][number]) {
    if (result.media_type === 'person') {
      return addProfileImageUrls(result);
    }
    if (result.media_type === 'movie' || result.media_type === 'tv') {
      return addPosterImageUrls(result);
    }
    return result;
  }

  function matchesSearchYear(result: MultiSearchResult, year?: number) {
    if (year === undefined || result.media_type === 'person') {
      return true;
    }
    const date = result.media_type === 'movie' ? result.release_date : result.first_air_date;
    return date?.startsWith(`${year}-`) ?? false;
  }

  type SearchHit = { id: number; media_type?: string } & RankableResult;

  type SearchPage<T> = { results: T[]; totalPages: number };

  /**
   * The index hits a page can receive: one member of the union when narrowed to
   * a media type (so a movie page gets `Movie`-shaped hits), all of it otherwise.
   */
  type IndexHit<M extends FuzzyMediaType | undefined> = M extends FuzzyMediaType
    ? Extract<MultiSearchResult, { media_type: M }>
    : MultiSearchResult;

  function isIndexHitOf<M extends FuzzyMediaType | undefined>(mediaType: M) {
    return function (hit: MultiSearchResult): hit is IndexHit<M> {
      return mediaType === undefined || hit.media_type === mediaType;
    };
  }

  /**
   * How the local index takes part in a search.
   *
   * - `merge`: on the first page, the index runs alongside TMDB and its hits
   *   are fused into TMDB's page, so a close match TMDB buried on a later page
   *   (or a typo it cannot match at all) still surfaces at the top. Used by the
   *   full search page.
   * - `fallback`: the index is consulted only when TMDB has nothing. Used by
   *   the command palette, where every keystroke would otherwise pay a database
   *   round trip plus a details fetch per hit.
   */
  type IndexMode = 'merge' | 'fallback';

  type IndexOptions<M extends FuzzyMediaType | undefined> = {
    parsed: ParsedSearchQuery;
    /** Media type of the page; narrows the index and keys deduplication. */
    mediaType: M;
    page: string;
    limit: number;
    mode: IndexMode;
  };

  /**
   * Identity of a result across sources: media type and TMDB id. Single-type
   * pages carry no `media_type`, so the requested type stands in for it.
   */
  function keyOf(result: SearchHit, mediaType?: FuzzyMediaType) {
    return `${result.media_type ?? mediaType}:${result.id}`;
  }

  function keyOfHit(hit: SearchIndexHit) {
    return `${hit.mediaType}:${hit.tmdbId}`;
  }

  /**
   * Hydrates the index hits TMDB's page does not already have, best-ranked
   * first, up to `limit`. Only these need a details fetch; hits TMDB also
   * returned already carry full display data.
   */
  const hydrateMissing = Effect.fnUntraced(function* <M extends FuzzyMediaType | undefined>(
    hits: readonly SearchIndexHit[],
    tmdb: SearchHit[],
    limit: number,
    mediaType: M,
  ): Effect.fn.Return<IndexHit<M>[], OperationError> {
    const known = new Set(tmdb.map((result) => keyOf(result, mediaType)));
    const missing = hits.filter((hit) => !known.has(keyOfHit(hit))).slice(0, limit);
    if (missing.length === 0) {
      return [];
    }
    const hydrated = yield* hydrateSearchIndexHits(missing);
    return hydrated.filter(isIndexHitOf(mediaType));
  });

  /**
   * Reciprocal-rank fusion of TMDB's page with the index's ranking. Each source
   * contributes `1 / (k + rank)`, so a result both sources found outranks a
   * one-source candidate without pretending TMDB popularity and trigram
   * similarity share a scale. Stable, so ties keep TMDB-then-index order.
   */
  function fuseByRank<T extends SearchHit, H extends SearchHit>(
    tmdb: T[],
    hits: readonly SearchIndexHit[],
    hydrated: H[],
    mediaType?: FuzzyMediaType,
  ): (T | H)[] {
    const scores = new Map<string, number>();
    function credit(key: string, rank: number) {
      scores.set(key, (scores.get(key) ?? 0) + 1 / (RRF_K + rank));
    }
    tmdb.forEach((result, index) => credit(keyOf(result, mediaType), index + 1));
    hits.forEach((hit, index) => credit(keyOfHit(hit), index + 1));

    function scoreOf(result: T | H) {
      return scores.get(keyOf(result, mediaType)) ?? 0;
    }
    return [...tmdb, ...hydrated].sort((a, b) => scoreOf(b) - scoreOf(a));
  }

  /**
   * Completes a TMDB page with the local index and ranks it. Title-match tier
   * (see {@link rankByTitleMatch}) is the primary order — TMDB's popularity
   * blend puts "Alien: Romulus" above "Alien" for "alien" — and within a tier
   * {@link fuseByRank} combines the two sources' ranks.
   *
   * The index has no release-year data, so a year-filtered page only receives
   * hits when TMDB found nothing at all, and their hydrated dates must match.
   * When TMDB is empty the index page
   * stands in for it as a single page, in the index's own order.
   */
  const completeWithIndex = Effect.fnUntraced(function* <
    T extends SearchHit,
    M extends FuzzyMediaType | undefined,
  >(
    tmdbPage: Effect.Effect<SearchPage<T>, OperationError>,
    { parsed, mediaType, page, limit, mode }: IndexOptions<M>,
  ): Effect.fn.Return<SearchPage<T | IndexHit<M>>, OperationError> {
    const { title } = parsed;
    const shouldMergeIndex = mode === 'merge' && parsed.year === undefined;

    // In merge mode the index query runs alongside TMDB; in fallback mode it
    // only runs when TMDB found nothing.
    const [tmdb, mergedHits] = shouldMergeIndex
      ? yield* Effect.all([tmdbPage, fuzzyHits(title, page, limit, mediaType)], {
          concurrency: 'unbounded',
        })
      : ([yield* tmdbPage, []] as const);
    const tmdbEmpty = tmdb.results.length === 0;
    const shouldUseIndexFallback = !shouldMergeIndex && tmdbEmpty;
    const hits = shouldUseIndexFallback
      ? yield* fuzzyHits(title, page, limit, mediaType)
      : mergedHits;

    const hydrationLimit = tmdbEmpty ? limit : HYDRATION_CAP;
    const hydratedCandidates = yield* hydrateMissing(hits, tmdb.results, hydrationLimit, mediaType);
    const hydrated = hydratedCandidates.filter((hit) => matchesSearchYear(hit, parsed.year));

    if (tmdbEmpty) {
      return { results: hydrated, totalPages: hydrated.length > 0 ? 1 : tmdb.totalPages };
    }
    const fusedResults = fuseByRank(tmdb.results, hits, hydrated, mediaType);
    const rankedResults = rankByTitleMatch(title, fusedResults);
    return {
      results: rankedResults,
      totalPages: tmdb.totalPages,
    };
  });

  type TmdbPage<T> = SearchPage<T> & { totalResults: number };

  /**
   * One TMDB page for a single-type search: with the parsed filters first, and
   * when that has no matches at all, the raw query unfiltered so misparsed
   * titles still return results.
   */
  const fetchSingleTypePage = Effect.fnUntraced(function* <T>(
    parsed: ParsedSearchQuery,
    query: string,
    fetchPage: (title: string, year?: number) => Effect.Effect<TmdbPage<T>, OperationError>,
  ): Effect.fn.Return<SearchPage<T>, OperationError> {
    if (hasQueryFilters(parsed)) {
      const filtered = yield* fetchPage(parsed.title, parsed.year);
      if (filtered.totalResults > 0) {
        return filtered;
      }
    }
    return yield* fetchPage(query);
  });

  const searchMultiMovies = Effect.fnUntraced(function* (
    title: string,
    page: string,
    year?: number,
  ): Effect.fn.Return<SearchMultiResult | null, OperationError> {
    const { movies, totalPages, totalResults } = yield* fetchMoviesBySearchQuery(title, page, year);

    if (totalResults === 0) {
      return null;
    }

    return {
      results: movies.map((movie) => ({ ...movie, media_type: 'movie' as const })),
      totalPages,
    };
  });

  const searchMultiTvShows = Effect.fnUntraced(function* (
    title: string,
    page: string,
    year?: number,
  ): Effect.fn.Return<SearchMultiResult | null, OperationError> {
    const { tvShows, totalPages, totalResults } = yield* fetchTvShowsBySearchQuery(
      title,
      page,
      year,
    );

    if (totalResults === 0) {
      return null;
    }

    return {
      results: tvShows.map((tvShow) => ({ ...tvShow, media_type: 'tv' as const })),
      totalPages,
    };
  });

  const searchMultiPersons = Effect.fnUntraced(function* (
    title: string,
    page: string,
  ): Effect.fn.Return<SearchMultiResult | null, OperationError> {
    const { persons, totalPages, totalResults } = yield* fetchPersonsBySearchQuery(title, page);

    if (totalResults === 0) {
      return null;
    }

    return {
      results: persons.map((person) => ({ ...person, media_type: 'person' as const })),
      totalPages,
    };
  });

  function searchMultiByType(
    parsed: ParsedSearchQuery,
    page: string,
  ): Effect.Effect<SearchMultiResult | null, OperationError> {
    if (parsed.mediaType === 'movie') {
      return searchMultiMovies(parsed.title, page, parsed.year);
    }

    if (parsed.mediaType === 'tv') {
      return searchMultiTvShows(parsed.title, page, parsed.year);
    }

    return searchMultiPersons(parsed.title, page);
  }

  const searchMultiYearFanout = Effect.fnUntraced(function* (
    title: string,
    page: string,
    year: number,
  ): Effect.fn.Return<SearchMultiResult | null, OperationError> {
    const [movieResults, tvResults, personResults] = yield* Effect.all(
      [
        fetchMoviesBySearchQuery(title, page, year),
        fetchTvShowsBySearchQuery(title, page, year),
        fetchPersonsBySearchQuery(title, page),
      ],
      { concurrency: 'unbounded' },
    );

    const totalResults =
      movieResults.totalResults + tvResults.totalResults + personResults.totalResults;

    if (totalResults === 0) {
      return null;
    }

    const merged = [
      ...movieResults.movies.map((movie) => ({ ...movie, media_type: 'movie' as const })),
      ...tvResults.tvShows.map((tvShow) => ({ ...tvShow, media_type: 'tv' as const })),
      ...personResults.persons.map((person) => ({ ...person, media_type: 'person' as const })),
    ].sort((a, b) => b.popularity - a.popularity);

    return {
      results: merged,
      totalPages: Math.max(movieResults.totalPages, tvResults.totalPages, personResults.totalPages),
    };
  });

  function searchMultiFiltered(
    parsed: ParsedSearchQuery,
    page: string,
  ): Effect.Effect<SearchMultiResult | null, OperationError> {
    if (parsed.mediaType !== undefined) {
      return searchMultiByType(parsed, page);
    }

    if (parsed.year !== undefined) {
      return searchMultiYearFanout(parsed.title, page, parsed.year);
    }

    return Effect.succeed(null);
  }

  /**
   * One TMDB page for the multi search: the filtered path when the query has a
   * year or media-type keyword and it finds anything, else the raw query on the
   * plain multi endpoint.
   */
  const fetchMultiPage = Effect.fnUntraced(function* (
    parsed: ParsedSearchQuery,
    query: string,
    page: string,
  ): Effect.fn.Return<SearchMultiResult, OperationError> {
    const filtered = yield* searchMultiFiltered(parsed, page);
    if (filtered) {
      return filtered;
    }
    return yield* fetchMultiSearchQuery(query, page);
  });

  /**
   * A trailing year in the query (e.g. "heat 1995") is used as a release-year
   * filter, and a trailing media-type keyword (e.g. "heat movie") is stripped
   * from the title. When the filtered search has no matches at all, the raw
   * query is retried unfiltered so misparsed titles still return results. Every
   * page is ordered by title-match tier; on page one, without a year filter,
   * the local fuzzy index is rank-fused with TMDB.
   *
   * @param query - The search query string
   * @param page - The page number to fetch
   * @returns Object containing movies array and total pages
   */
  const getSearchMovies = Effect.fnUntraced(function* (
    query: string,
    page = 1,
  ): Effect.fn.Return<SearchMoviesResult, OperationError> {
    const parsed = parseSearchQuery(query);
    const { results, totalPages } = yield* completeWithIndex(
      fetchSingleTypePage(parsed, query, (title, year) =>
        Effect.gen(function* () {
          const { movies, ...rest } = yield* fetchMoviesBySearchQuery(title, String(page), year);
          return { results: movies, ...rest };
        }),
      ),
      { parsed, mediaType: 'movie', page: String(page), limit: INDEX_PAGE_LIMIT, mode: 'merge' },
    );
    return { movies: results.map(addPosterImageUrls), totalPages };
  });

  /**
   * A trailing year in the query (e.g. "the office 2005") is used as a
   * first-air-date filter, and a trailing media-type keyword is stripped from
   * the title. When the filtered search has no matches at all, the raw query is
   * retried unfiltered. Every page is ordered by title-match tier; on page one,
   * without a year filter, the local fuzzy index is rank-fused with TMDB.
   *
   * @param query - The search query string
   * @param page - The page number to fetch
   * @returns Object containing TV shows array and total pages
   */
  const getSearchTvShows = Effect.fnUntraced(function* (
    query: string,
    page = 1,
  ): Effect.fn.Return<SearchTvShowsResult, OperationError> {
    const parsed = parseSearchQuery(query);
    const { results, totalPages } = yield* completeWithIndex(
      fetchSingleTypePage(parsed, query, (title, year) =>
        Effect.gen(function* () {
          const { tvShows, ...rest } = yield* fetchTvShowsBySearchQuery(title, String(page), year);
          return { results: tvShows, ...rest };
        }),
      ),
      { parsed, mediaType: 'tv', page: String(page), limit: INDEX_PAGE_LIMIT, mode: 'merge' },
    );
    return { tvShows: results.map(addPosterImageUrls), totalPages };
  });

  /**
   * Trailing year and media-type tokens (e.g. "brad pitt person") are stripped
   * from the title before searching; persons have no year filter. When the
   * stripped search has no matches at all, the raw query is retried. Every page
   * is ordered by name-match tier; on page one, without a year token, the local
   * fuzzy index is rank-fused with TMDB.
   *
   * @param query - The search query string
   * @param page - The page number to fetch
   * @returns Object containing persons array and total pages
   */
  const getSearchPersons = Effect.fnUntraced(function* (
    query: string,
    page = 1,
  ): Effect.fn.Return<SearchPersonsResult, OperationError> {
    const parsed = parseSearchQuery(query);
    const { results, totalPages } = yield* completeWithIndex(
      fetchSingleTypePage(parsed, query, (title) =>
        Effect.gen(function* () {
          const { persons, ...rest } = yield* fetchPersonsBySearchQuery(title, String(page));
          return { results: persons, ...rest };
        }),
      ),
      { parsed, mediaType: 'person', page: String(page), limit: INDEX_PAGE_LIMIT, mode: 'merge' },
    );
    return { persons: results.map(addProfileImageUrls), totalPages };
  });

  const searchMulti = Effect.fnUntraced(function* (
    query: string,
    page: number,
    limit: number,
    mode: IndexMode,
  ): Effect.fn.Return<SearchMultiResult, OperationError> {
    const parsed = parseSearchQuery(query);
    const { results, totalPages } = yield* completeWithIndex(
      fetchMultiPage(parsed, query, String(page)),
      { parsed, mediaType: parsed.mediaType, page: String(page), limit, mode },
    );
    return { results: results.map(withImageUrls), totalPages };
  });

  /**
   * A trailing media-type keyword ("heat movie", "the office tv show",
   * "brad pitt person") narrows the search to that endpoint. Otherwise, when the
   * query ends in a year (e.g. "heat 1995") — TMDB's multi endpoint has no year
   * parameter — the movie and TV endpoints are searched in parallel with the
   * year filter, plus the person endpoint with the year-stripped title so people
   * are not lost to the filter, and merged by popularity. On the first page,
   * ordinary title searches merge TMDB and local fuzzy candidates. Title-match
   * tiers provide the primary order, with reciprocal-rank fusion inside each
   * tier. Year-filtered searches use the index only as an empty-result fallback;
   * hydrated movie/TV dates must match the requested year.
   *
   * @param query - The search query string
   * @param page - The page number to fetch
   * @returns Object containing mixed results array and total pages
   */
  function getSearchMulti(query: string, page = 1) {
    return searchMulti(query, page, INDEX_PAGE_LIMIT, 'merge');
  }

  /**
   * Command-palette suggestions stay TMDB-first so a sleeping database cannot
   * delay every keystroke. The local index remains the typo fallback when TMDB
   * returns nothing, sized to the dropdown.
   *
   * @param query - The search query string, as typed.
   * @returns A single page of mixed results in the multi-search shape.
   */
  function getSearchSuggestions(query: string) {
    return searchMulti(query, 1, SUGGESTION_LIMIT, 'fallback');
  }

  return {
    getSearchMovies,
    getSearchTvShows,
    getSearchPersons,
    getSearchMulti,
    getSearchSuggestions,
  };
}
