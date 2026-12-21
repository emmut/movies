import { expect, type Page, test } from '@playwright/test';

import { closeDiscoverFilters, openDiscoverFilters, openDiscoverGenres } from './helpers';

// End-to-end coverage for the discover page. These exercise the client-side
// URL-state machine (nuqs) that drives React Query refetches: genre pills,
// the media-type toggle, sort/runtime selects, watch-provider popover, and
// pagination. We assert on the deep-linkable URL and the app shell rather than
// on TMDB content (which changes daily); the grid is only checked for
// "renders cards OR a graceful empty state".

const MOVIE_ONLY_GENRE_ID = '28'; // Action — exists for movies, not TV
const SHARED_GENRE_ID = '35'; // Comedy — exists for both movies and TV

function discoverUrl(searchParams?: Record<string, string>) {
  const params = new URLSearchParams(searchParams);
  const query = params.toString();

  return query ? `/discover?${query}` : '/discover';
}

async function expectDiscoverShell(page: Page) {
  await expect(page.getByRole('heading', { name: /^discover$/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /^movies$/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /^tv shows$/i })).toBeVisible();

  await expect(page.getByRole('button', { name: /^filters(?: \(\d+\))?$/i })).toBeVisible();
  await expect(page.locator('#content')).toBeVisible();
}

async function selectOption(page: Page, label: string, option: string) {
  await closeDiscoverFilters(page);
  if (!(await page.getByLabel(label).filter({ visible: true }).isVisible())) {
    await openDiscoverFilters(page);
  }
  await page.getByLabel(label).filter({ visible: true }).click();
  await page.getByRole('option', { name: option }).click();
}

async function waitForDiscoverUrl(page: Page, matcher: RegExp) {
  await expect(page).toHaveURL(matcher, { timeout: 15_000 });
}

// Waits for the results region to settle into either a populated grid or a
// graceful empty state, without asserting on specific (volatile) TMDB titles.
async function expectResultsSettled(page: Page, mediaType: 'movie' | 'tv') {
  const container = page.locator('#content');
  const cards = container.locator(`a[href^="/${mediaType}/"]`);
  const emptyState = container.getByText(/no .*(found|was found)/i);

  await expect(cards.first().or(emptyState)).toBeVisible({ timeout: 15_000 });
}

test.describe('discover page shell', () => {
  test('renders the controls and result region', async ({ page }) => {
    const response = await page.goto('/discover');

    expect(response?.ok()).toBeTruthy();
    await expectDiscoverShell(page);
    await openDiscoverGenres(page);
    await expect(page.getByRole('button', { name: /action/i })).toBeVisible();
    await expectResultsSettled(page, 'movie');
  });

  test('loads without throwing a page error', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await page.goto('/discover');
    await expectDiscoverShell(page);
    await expectResultsSettled(page, 'movie');

    expect(pageErrors, `unexpected page errors:\n${pageErrors.join('\n')}`).toEqual([]);
  });

  test('skip-to-content link targets the results region', async ({ page }) => {
    await page.goto('/discover');
    await expectDiscoverShell(page);

    // The skip link is visually clipped (sr-only) until focused, so a plain
    // click is intercepted by the header. Activate it via the keyboard the way
    // a real keyboard user would.
    const skipLink = page.getByRole('link', { name: /skip to content/i });
    await skipLink.focus();
    await skipLink.press('Enter');
    await waitForDiscoverUrl(page, /#content$/);
  });
});

test.describe('deep links', () => {
  test('opens directly to tv mode from a deep link', async ({ page }) => {
    await page.goto(discoverUrl({ mediaType: 'tv', page: '2', runtime: '90' }));

    await expectDiscoverShell(page);
    await expect(page.getByRole('button', { name: /^tv shows$/i })).toHaveClass(/bg-white/);
    await openDiscoverFilters(page);
    await expect(page.getByLabel('Runtime').filter({ visible: true })).toContainText(/up to 90 min/i);
    await waitForDiscoverUrl(page, /mediaType=tv/);
    await waitForDiscoverUrl(page, /page=2/);
    await expectResultsSettled(page, 'tv');
  });

  test('hydrates sort and genre state from a deep link', async ({ page }) => {
    await page.goto(discoverUrl({ genreId: SHARED_GENRE_ID, sort_by: 'vote_average.desc' }));

    await expectDiscoverShell(page);
    await openDiscoverFilters(page);
    await expect(page.getByLabel('Sort By').filter({ visible: true })).toContainText(/rating \(high to low\)/i);
    await openDiscoverGenres(page);
    await expect(
      page.getByRole('button', { name: /^comedy$/i }).locator('[data-active="true"]'),
    ).toBeVisible();
    await expectResultsSettled(page, 'movie');
  });
});

test.describe('media-type toggle', () => {
  test('switches between movies and tv without an RSC navigation', async ({ page }) => {
    await page.goto('/discover');
    await expectDiscoverShell(page);

    // The toggle updates URL state shallowly and lets React Query refetch — it
    // must NOT trigger a server RSC navigation to the new (tv) discover route.
    // We look only for a non-prefetch RSC request carrying mediaType=tv; that
    // is the "duplicate refetch" this route guards against. Ambient prefetch
    // traffic (nav/pagination links) is excluded via the prefetch header.
    const rscNavigations: string[] = [];
    page.on('request', (request) => {
      const url = request.url();
      const headers = request.headers();
      const isRsc = url.includes('_rsc=') || (headers.accept ?? '').includes('text/x-component');
      const isPrefetch = 'next-router-prefetch' in headers;
      const isTvDiscover = url.includes('/discover') && url.includes('mediaType=tv');
      if (isTvDiscover && isRsc && !isPrefetch) {
        rscNavigations.push(url);
      }
    });

    await page.getByRole('button', { name: /^tv shows$/i }).click();
    await waitForDiscoverUrl(page, /mediaType=tv/);
    await expect(page.getByRole('button', { name: /^tv shows$/i })).toHaveClass(/bg-white/);

    expect(rscNavigations).toEqual([]);
  });

  test('clears a movie-only genre when switching to tv', async ({ page }) => {
    await page.goto(discoverUrl({ genreId: MOVIE_ONLY_GENRE_ID }));
    await expectDiscoverShell(page);
    await waitForDiscoverUrl(page, new RegExp(`genreId=${MOVIE_ONLY_GENRE_ID}`));

    await page.getByRole('button', { name: /^tv shows$/i }).click();

    await waitForDiscoverUrl(page, /mediaType=tv/);
    await expect(page).not.toHaveURL(new RegExp(`genreId=${MOVIE_ONLY_GENRE_ID}`));
  });

  test('keeps a shared genre when switching media type', async ({ page }) => {
    await page.goto(discoverUrl({ genreId: SHARED_GENRE_ID }));
    await expectDiscoverShell(page);
    await waitForDiscoverUrl(page, new RegExp(`genreId=${SHARED_GENRE_ID}`));

    await page.getByRole('button', { name: /^tv shows$/i }).click();

    await waitForDiscoverUrl(page, /mediaType=tv/);
    await waitForDiscoverUrl(page, new RegExp(`genreId=${SHARED_GENRE_ID}`));
  });

  test('resets pagination to page 1 when switching media type', async ({ page }) => {
    await page.goto(discoverUrl({ page: '3' }));
    await expectDiscoverShell(page);

    await page.getByRole('button', { name: /^tv shows$/i }).click();

    await waitForDiscoverUrl(page, /mediaType=tv/);
    await expect(page).not.toHaveURL(/page=3/);
  });

  test('shows tv-specific sort options in tv mode', async ({ page }) => {
    await page.goto(discoverUrl({ mediaType: 'tv' }));
    await expectDiscoverShell(page);

    await selectOption(page, 'Sort By', 'First Air Date (Newest)');
    await waitForDiscoverUrl(page, /sort_by=first_air_date\.desc/);
  });
});

test.describe('genre navigation', () => {
  test('uses a multi-select dropdown when the discover container is narrow', async ({ page }) => {
    const accessibilityWarnings: string[] = [];
    page.on('console', (message) => {
      if (
        /large number of updates inside startTransition|blocked aria-hidden|tree hydrated but some attributes/i.test(
          message.text(),
        )
      ) {
        accessibilityWarnings.push(message.text());
      }
    });

    // At this width the discover container is wider than the old 56rem cutoff,
    // but the desktop filter groups do not have enough room to stay on one row.
    await page.setViewportSize({ width: 1220, height: 800 });
    await page.goto('/discover');
    await expectDiscoverShell(page);

    const filtersButton = page.getByRole('button', { name: /^filters(?: \(\d+\))?$/i });
    await expect(filtersButton).toBeVisible();
    await expect(page.getByRole('button', { name: /^comedy$/i })).toBeHidden();

    const mediaTypeToggle = page.getByRole('button', { name: /^movies$/i });
    const mediaTypeXBeforeOpen = (await mediaTypeToggle.boundingBox())?.x;

    await filtersButton.click();
    const genrePopover = page.locator('[data-slot="popover-content"]').filter({
      has: page.getByRole('heading', { name: /^filters$/i }),
    });
    await expect(genrePopover.getByRole('heading', { name: /^genres$/i })).toBeVisible();
    // Read both controls in the same animation frame. Separate boundingBox
    // calls can sample different points in the popover's opening animation.
    await expect.poll(() => genrePopover.locator('[data-slot="select-trigger"]').evaluateAll(([sort, runtime]) =>
      Math.abs(sort.getBoundingClientRect().top - runtime.getBoundingClientRect().top),
    )).toBeLessThan(1);
    await expect
      .poll(async () => (await mediaTypeToggle.boundingBox())?.x)
      .toBe(mediaTypeXBeforeOpen);

    await expect.poll(async () => Math.round((await genrePopover.boundingBox())?.width ?? 0)).toBe(672);

    const comedyFilter = genrePopover.getByRole('button', { name: /^comedy$/i });
    await comedyFilter.click();
    await expect(comedyFilter).toHaveAttribute('aria-pressed', 'true');

    await waitForDiscoverUrl(page, new RegExp(`genreId=${SHARED_GENRE_ID}`));
    await expect(filtersButton).toHaveAccessibleName('Filters (1)');
    await expect(filtersButton.locator('[data-slot="filter-count"]')).toHaveText('1');

    const clearButton = genrePopover.getByRole('button', { name: /^clear all$/i });
    await clearButton.click();
    await expect(page).not.toHaveURL(new RegExp(`genreId=${SHARED_GENRE_ID}`));
    await expect(clearButton).toBeVisible();
    await expect(clearButton).toBeDisabled();
    await expect(clearButton).not.toHaveAttribute('aria-hidden');
    expect(accessibilityWarnings).toEqual([]);
  });

  test('selecting a genre pill updates the URL and resets to page 1', async ({ page }) => {
    await page.goto(discoverUrl({ page: '2' }));
    await expectDiscoverShell(page);

    await openDiscoverGenres(page);
    await page.getByRole('button', { name: /^comedy$/i }).click();

    await waitForDiscoverUrl(page, new RegExp(`genreId=${SHARED_GENRE_ID}`));
    await expect(page).not.toHaveURL(/page=2/);
  });

  test('clicking the active genre again clears the filter', async ({ page }) => {
    await page.goto(discoverUrl({ genreId: SHARED_GENRE_ID }));
    await expectDiscoverShell(page);
    await waitForDiscoverUrl(page, new RegExp(`genreId=${SHARED_GENRE_ID}`));

    await openDiscoverGenres(page);
    await page.getByRole('button', { name: /^comedy$/i }).click();

    await expect(page).not.toHaveURL(new RegExp(`genreId=${SHARED_GENRE_ID}`));
  });

  test('clears every filter from the desktop toolbar', async ({ page }) => {
    await page.goto(
      discoverUrl({
        genreId: SHARED_GENRE_ID,
        sort_by: 'vote_average.desc',
        runtime: '90',
        with_origin_country: 'SE',
      }),
    );
    await expectDiscoverShell(page);

    await openDiscoverFilters(page);
    const watchProviders = page.getByRole('button', { name: /^watch providers$/i });
    const clearButton = page.getByRole('dialog', { name: 'Filters', exact: true }).getByRole('button', { name: /^clear all$/i });
    await expect(watchProviders).toBeVisible();
    await expect(clearButton).toBeEnabled();

    await clearButton.click();

    await expect(page).not.toHaveURL(/genreId=|sort_by=|runtime=|with_origin_country=/);
  });
});

test.describe('sidebar navigation', () => {
  test('returning through the nav menu resets discover; browser back restores it', async ({
    page,
  }) => {
    const activePageNumber = page.locator('[data-slot="pagination-link"][data-active="true"]');

    await page.goto('/discover');
    await expectDiscoverShell(page);
    await expectResultsSettled(page, 'movie');

    // Reach the tv/comedy/page-2 view by clicking, not by deep link, so the
    // round trip below starts from the same router state a real user's
    // session is in: the media-type toggle and genre pill are shallow nuqs
    // updates, pagination is a real navigation — the mix is what
    // historically left stale state behind.
    await page.getByRole('button', { name: /^tv shows$/i }).click();
    await waitForDiscoverUrl(page, /mediaType=tv/);
    await openDiscoverGenres(page);
    await page.getByRole('button', { name: /^comedy$/i }).click();
    await waitForDiscoverUrl(page, new RegExp(`genreId=${SHARED_GENRE_ID}`));
    await closeDiscoverFilters(page);
    await page.getByRole('button', { name: /go to next page/i }).click();
    await waitForDiscoverUrl(page, /page=2/);
    await expect(activePageNumber).toHaveText('2', { timeout: 15_000 });

    const nav = page.getByRole('navigation', { name: 'Main' });
    await nav.getByRole('link', { name: 'Home' }).click();
    await page.waitForURL((url) => url.pathname === '/');

    // A fresh menu navigation must not resurrect the previous view: the URL
    // is exactly /discover (no params), movies mode is back, no genre is
    // selected, and pagination is back on page 1.
    await nav.getByRole('link', { name: 'Discover' }).click();
    await waitForDiscoverUrl(page, /\/discover$/);
    await expect(page.getByRole('button', { name: /^movies$/i })).toHaveClass(/bg-white/, {
      timeout: 15_000,
    });
    await expect(
      page.getByRole('button', { name: /^comedy$/i }).locator('[data-active="true"]'),
    ).toHaveCount(0);
    await expectResultsSettled(page, 'movie');
    await expect(activePageNumber).toHaveText('1', { timeout: 15_000 });

    // Browser history is the opposite contract: going back must restore the
    // previously visited discover view — media type, genre, and page number.
    await page.goBack(); // home
    await page.goBack(); // /discover?mediaType=tv&genreId=35&page=2
    await waitForDiscoverUrl(page, /mediaType=tv/);
    await waitForDiscoverUrl(page, new RegExp(`genreId=${SHARED_GENRE_ID}`));
    await waitForDiscoverUrl(page, /page=2/);
    await expect(activePageNumber).toHaveText('2', { timeout: 15_000 });
  });
});

test.describe('filters', () => {
  test('groups filter controls into one popover when the discover container is narrow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 400, height: 800 });
    await page.goto('/discover');
    await expectDiscoverShell(page);

    const filtersButton = page.getByRole('button', { name: /^filters$/i });
    await filtersButton.click();

    const filtersPopover = page.locator('[data-slot="popover-content"]').filter({
      has: page.getByRole('heading', { name: /^filters$/i }),
    });
    await expect(filtersPopover.getByRole('heading', { name: /^genres$/i })).toBeVisible();
    await expect(filtersPopover.getByRole('heading', { name: /^more filters$/i })).toBeVisible();
    await expect(filtersPopover.getByLabel('Sort By')).toBeVisible();
    await expect(filtersPopover.getByLabel('Runtime')).toBeVisible();
    await expect(filtersPopover.getByRole('button', { name: /^origin country$/i })).toBeVisible();
    await expect(filtersPopover.getByRole('button', { name: /^watch providers$/i })).toBeVisible();

    const [sortBounds, runtimeBounds] = await Promise.all([
      filtersPopover.getByLabel('Sort By').boundingBox(),
      filtersPopover.getByLabel('Runtime').boundingBox(),
    ]);
    expect(sortBounds).not.toBeNull();
    expect(runtimeBounds).not.toBeNull();
    expect(runtimeBounds?.y ?? 0).toBeGreaterThan(sortBounds?.y ?? 0);

    await filtersPopover.getByLabel('Runtime').click();
    await page.getByRole('option', { name: 'Up to 90 min' }).click();

    await waitForDiscoverUrl(page, /runtime=90/);
    await expect(page.getByRole('button', { name: /^filters \(1\)$/i })).toBeVisible();

    // Every control must apply from the compact popover, not just render: a
    // selection that fails to persist would only be caught here, since the
    // other filter tests exercise the wide layout.
    await filtersPopover.getByLabel('Sort By').click();
    await page.getByRole('option', { name: 'Rating (High to Low)' }).click();
    await waitForDiscoverUrl(page, /sort_by=vote_average\.desc/);
    await expect(page.getByRole('button', { name: /^filters \(2\)$/i })).toBeVisible();

    await filtersPopover.getByRole('button', { name: /^origin country$/i }).click();
    const originCountryPopover = page.locator('[data-slot="popover-content"]').filter({
      has: page.getByPlaceholder(/search all countries/i),
    });
    await originCountryPopover.getByRole('button', { name: /^sweden$/i }).click();
    await waitForDiscoverUrl(page, /with_origin_country=SE/);
    await expect(page.getByRole('button', { name: /^filters \(3\)$/i })).toBeVisible();
    // Close only the nested country popover so it can't cover the next trigger.
    await page.keyboard.press('Escape');

    await filtersPopover.getByRole('button', { name: /^watch providers$/i }).click();
    const watchProviderPopover = page.locator('[data-slot="popover-content"]').filter({
      hasNot: page.getByRole('heading', { name: /^filters$/i }),
    });
    const providers = watchProviderPopover.getByRole('button').filter({
      hasNotText: /clear all/i,
    });
    await expect(providers.first()).toBeVisible();
    await providers.first().click();
    await waitForDiscoverUrl(page, /with_watch_providers=/);
    await expect(page.getByRole('button', { name: /^filters \(4\)$/i })).toBeVisible();
  });

  test('updates sort, runtime, and pagination query state', async ({ page }) => {
    await page.goto('/discover');
    await expectDiscoverShell(page);

    await selectOption(page, 'Sort By', 'Rating (High to Low)');
    await waitForDiscoverUrl(page, /sort_by=vote_average\.desc/);

    await selectOption(page, 'Runtime', 'Up to 90 min');
    await waitForDiscoverUrl(page, /runtime=90/);

    await closeDiscoverFilters(page);
    await page.getByRole('button', { name: '2', exact: true }).click();
    await waitForDiscoverUrl(page, /page=2/);

    // Paginating scrolls imperatively; the URL never carries a fragment.
    await expect.poll(() => page.evaluate(() => window.location.hash), { timeout: 5_000 }).toBe('');
  });

  test('resets pagination to page 1 when a filter changes', async ({ page }) => {
    await page.goto(discoverUrl({ page: '3' }));
    await expectDiscoverShell(page);

    await selectOption(page, 'Sort By', 'Rating (High to Low)');

    await waitForDiscoverUrl(page, /sort_by=vote_average\.desc/);
    await expect(page).not.toHaveURL(/page=3/);
  });

  test('clearing the runtime filter removes it from the URL', async ({ page }) => {
    await page.goto(discoverUrl({ runtime: '90' }));
    await expectDiscoverShell(page);
    await openDiscoverFilters(page);
    await expect(page.getByLabel('Runtime').filter({ visible: true })).toContainText(/up to 90 min/i);

    await selectOption(page, 'Runtime', 'Any');

    await expect(page).not.toHaveURL(/runtime=/);
  });

  test('selects and clears watch provider filters', async ({ page }) => {
    await page.goto('/discover');
    await expectDiscoverShell(page);

    await openDiscoverFilters(page);
    const trigger = page.getByRole('button', { name: /^watch providers$/i });
    await trigger.click();

    const providerPanel = page.locator('[data-slot="popover-content"]').filter({ has: page.getByRole('heading', { name: 'Watch Providers', exact: true }) });
    const providers = providerPanel.getByRole('button').filter({
      hasNotText: /clear all/i,
    });

    await expect(providers.first()).toBeVisible();
    await providers.first().click();
    // Selecting a provider writes the filter and keeps the popover open, so
    // "Clear all" becomes available without reopening. (watch_region is only
    // added to the URL when it differs from the user's default region.)
    await waitForDiscoverUrl(page, /with_watch_providers=/);
    // The trigger's visible value reflects the selection count.
    await expect(trigger).toContainText(/1 provider selected/i);

    await providerPanel.getByRole('button', { name: /clear all/i }).click();

    await expect(page).not.toHaveURL(/with_watch_providers=/);
  });

  test('selects, searches, and clears origin country filters', async ({ page }) => {
    await page.goto('/discover');
    await expectDiscoverShell(page);

    await openDiscoverFilters(page);
    const trigger = page.getByRole('button', { name: /^origin country$/i });
    await trigger.click();

    const popover = page.locator('[data-slot="popover-content"]').filter({ has: page.getByPlaceholder(/search all countries/i) });
    await popover.getByRole('button', { name: /^sweden$/i }).click();
    await waitForDiscoverUrl(page, /with_origin_country=SE/);
    // A single selection shows the country name instead of a count.
    await expect(trigger).toContainText(/sweden/i);

    // Non-curated countries are one search away.
    await popover.getByPlaceholder(/search all countries/i).fill('zimb');
    await popover.getByRole('button', { name: /^zimbabwe$/i }).click();
    await waitForDiscoverUrl(page, /with_origin_country=SE(,|%2C)ZW/);
    await expect(trigger).toContainText(/2 countries selected/i);

    await popover.getByRole('button', { name: /clear all/i }).click();

    await expect(page).not.toHaveURL(/with_origin_country=/);
  });
});
