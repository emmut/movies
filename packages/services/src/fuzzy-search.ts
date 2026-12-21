import 'server-only';
import { createSearchIndexReader } from '@movies/db/search-index';
import type { Database } from '@movies/services/database';

/** The host owns the connection; SQL, ranking and deadlines remain shared with web. */
export function createFuzzySearch(database?: Database) {
  if (!database) {
    return async function noIndex() {
      return [];
    };
  }
  return createSearchIndexReader(database).searchIndexFuzzy;
}
