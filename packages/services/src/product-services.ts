import 'server-only';
import { Layer } from 'effect';

import { ImdbRatings } from './catalog-imdb-service';
import { catalogLayer } from './catalog-service';
import { customListsLayer } from './custom-list-service';
import { discoveryLayer } from './discovery-service';
import { FuzzySearch } from './fuzzy-search';
import { homeLayer } from './home-service';
import { personLayer } from './person-service';
import { preferencesLayer } from './preferences-service';
import { searchLayer } from './search-service';
import { systemListsLayer } from './system-list-service';
import { TmdbTitleSource } from './title-source';

export const productServices = Layer.mergeAll(
  catalogLayer.pipe(Layer.provide(ImdbRatings.layer)),
  discoveryLayer,
  homeLayer,
  personLayer,
  searchLayer.pipe(Layer.provide(FuzzySearch.layer)),
  Layer.mergeAll(
    customListsLayer,
    systemListsLayer.pipe(Layer.provideMerge(preferencesLayer)),
  ).pipe(Layer.provide(TmdbTitleSource.layer)),
);
