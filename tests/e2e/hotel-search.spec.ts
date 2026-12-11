import { expect, test } from '../../fixtures/test-fixtures';
import { HOTEL_SEARCH_TEST_DATA } from '../../test-data/hotel-search-data';
import { getStayDateRange, StayDateRange } from '../../utils/dateHelper';
import { RateLimitOrBotProtectionError } from '../../utils/rateLimitGuard';
import { GuestConfiguration, HomePage } from '../../pages/HomePage';
import { SearchResultsPage } from '../../pages/SearchResultsPage';

async function prepareSearch(
  homePage: HomePage,
  destinationQuery: string,
  suggestionText: string,
  dateRange: StayDateRange,
  guests: GuestConfiguration,
): Promise<void> {
  await homePage.goto();
  await homePage.selectDestination(destinationQuery, suggestionText);
  await homePage.selectDates(dateRange);
  await homePage.configureGuests(guests);

  expect(await homePage.getDestinationValue()).toMatch(new RegExp(suggestionText, 'i'));
  expect(await homePage.getCheckInDateValue()).toBe(dateRange.checkInDisplay);
  expect(await homePage.getCheckOutDateValue()).toBe(dateRange.checkOutDisplay);
}

async function assertSubmittedSearch(
  searchResultsPage: SearchResultsPage,
  expectedKeyword: string,
  dateRange: StayDateRange,
  guests: GuestConfiguration,
): Promise<void> {
  const params = searchResultsPage.getSearchQueryParams();
  expect(params.get('keyword')?.toLowerCase()).toContain(expectedKeyword.toLowerCase());
  expect(params.get('startDate')).toBe(dateRange.checkInIso);
  expect(params.get('endDate')).toBe(dateRange.checkOutIso);
  expect(params.get('room1Adults')).toBe(String(guests.adults));
  expect(params.get('room1Children')).toBe(String(guests.children));
}

test.describe('GHA DISCOVERY Hotel Search - Positive Scenarios', () => {
  test('GHA_POS_001: Verify successful hotel search and availability filtering', async ({
    homePage,
    searchResultsPage,
  }) => {
    const scenario = HOTEL_SEARCH_TEST_DATA.primarySearchAndFilterCase;
    const dateRange = getStayDateRange(scenario.checkInOffsetDays, scenario.stayNights);

    await prepareSearch(
      homePage,
      scenario.destinationQuery,
      scenario.suggestionText,
      dateRange,
      scenario.guests,
    );
    await homePage.submitSearch();
    await searchResultsPage.waitForResultsLoaded();
    await assertSubmittedSearch(
      searchResultsPage,
      scenario.expectedUrlKeyword,
      dateRange,
      scenario.guests,
    );

    // Validate results header and initial rendered hotel cards before filtering
    const totalCountBefore = await searchResultsPage.getTotalResultsCount();
    expect(totalCountBefore).toBeGreaterThan(0);

    const initialVisibleCount = await searchResultsPage.getVisibleCardCount();
    expect(initialVisibleCount).toBeGreaterThan(0);

    // Apply "Show available hotels only" filter and verify result count & card compliance
    await searchResultsPage.setAvailableOnlyFilter(scenario.applyAvailableOnlyFilter);
    expect(await searchResultsPage.isAvailableOnlyFilterChecked()).toBe(true);

    await searchResultsPage.waitForTotalResultsCountAtMost(totalCountBefore);
    const totalCountAfter = await searchResultsPage.getTotalResultsCount();
    expect(totalCountAfter).toBeGreaterThan(0);

    const filteredCards = await searchResultsPage.getAllVisibleCardSummaries();
    expect(filteredCards.length).toBeGreaterThan(0);

    for (const card of filteredCards) {
      expect(card.name.length).toBeGreaterThan(0);
      expect(card.location.toLowerCase()).toContain(
        scenario.expectedLocationFragment.toLowerCase(),
      );
      expect(card.isUnavailable).toBe(false);
      expect(card.memberPriceValue).not.toBeNull();
      expect(card.memberPriceValue ?? 0).toBeGreaterThan(0);
      expect(card.hasBookNowCta).toBe(true);
    }
  });

  test('GHA_POS_002: Verify hotel collection filtering for Signature Luxury', async ({
    homePage,
    searchResultsPage,
  }) => {
    const scenario = HOTEL_SEARCH_TEST_DATA.primarySearchAndFilterCase;
    const collection = HOTEL_SEARCH_TEST_DATA.hotelCollectionFilter;
    const dateRange = getStayDateRange(scenario.checkInOffsetDays, scenario.stayNights);

    await prepareSearch(
      homePage,
      scenario.destinationQuery,
      scenario.suggestionText,
      dateRange,
      scenario.guests,
    );
    await homePage.submitSearch();
    await searchResultsPage.waitForResultsLoaded();
    await assertSubmittedSearch(
      searchResultsPage,
      scenario.expectedUrlKeyword,
      dateRange,
      scenario.guests,
    );

    const totalCountBefore = await searchResultsPage.getTotalResultsCount();
    expect(totalCountBefore).toBeGreaterThan(0);
    expect(await searchResultsPage.getVisibleCardCount()).toBeGreaterThan(0);

    await searchResultsPage.setHotelCollectionFilter(collection);

    await searchResultsPage.waitForTotalResultsCountAtMost(totalCountBefore);
    const totalCountAfter = await searchResultsPage.getTotalResultsCount();
    expect(totalCountAfter).toBeGreaterThan(0);

    const filteredCards = await searchResultsPage.getAllVisibleCardSummaries();
    expect(filteredCards.length).toBeGreaterThan(0);
    for (const card of filteredCards) {
      expect(card.collection.toLowerCase()).toBe(collection.toLowerCase());
    }
  });

  for (const scenario of HOTEL_SEARCH_TEST_DATA.additionalSearchCases) {
    test(`${scenario.testId}: Verify multi-guest hotel search for "${scenario.destinationQuery}"`, async ({
      homePage,
      searchResultsPage,
    }) => {
      const dateRange = getStayDateRange(scenario.checkInOffsetDays, scenario.stayNights);

      await homePage.goto();
      await homePage.searchHotels({
        destinationQuery: scenario.destinationQuery,
        suggestionText: scenario.suggestionText,
        dateRange,
        guests: scenario.guests,
      });

      await searchResultsPage.waitForResultsLoaded();
      await assertSubmittedSearch(
        searchResultsPage,
        scenario.expectedUrlKeyword,
        dateRange,
        scenario.guests,
      );

      expect(await searchResultsPage.getTotalResultsCount()).toBeGreaterThan(0);
      expect(await searchResultsPage.getVisibleCardCount()).toBeGreaterThan(0);

      const firstCard = await searchResultsPage.getHotelCardSummary(0);
      expect(firstCard.name.length).toBeGreaterThan(0);
      expect(firstCard.location.toLowerCase()).toContain(
        scenario.expectedLocationFragment.toLowerCase(),
      );
      if (!firstCard.isUnavailable) {
        expect(firstCard.memberPriceValue).not.toBeNull();
        expect(firstCard.memberPriceValue ?? 0).toBeGreaterThan(0);
      }
    });
  }

  test('GHA_POS_004: Verify sorting search results by Price: Low - High', async ({
    page,
    homePage,
    searchResultsPage,
  }) => {
    const scenario = HOTEL_SEARCH_TEST_DATA.sortScenario;
    const dateRange = getStayDateRange(scenario.checkInOffsetDays, scenario.stayNights);

    await prepareSearch(
      homePage,
      scenario.destinationQuery,
      scenario.suggestionText,
      dateRange,
      scenario.guests,
    );
    await homePage.submitSearch();
    await searchResultsPage.waitForResultsLoaded();
    await assertSubmittedSearch(
      searchResultsPage,
      scenario.destinationQuery,
      dateRange,
      scenario.guests,
    );
    await searchResultsPage.selectSortOption(scenario.sortOption);

    await expect(page).toHaveURL(/sortBy=price/);
    await expect(page).toHaveURL(/sortDirection=asc/);
    await searchResultsPage.waitForResultsLoaded();

    const prices = await searchResultsPage.getAvailableMemberPrices();
    expect(prices.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < prices.length; i++) {
      expect(prices[i]).toBeGreaterThanOrEqual(prices[i - 1]);
    }
  });
});

test.describe('GHA DISCOVERY Hotel Search - Negative & Safety Scenarios', () => {
  test('GHA_NEG_001: Verify empty-destination search submission shows inline validation error', async ({
    page,
    homePage,
  }) => {
    await homePage.goto();
    expect(await homePage.getDestinationValue()).toBe('');
    expect(await homePage.isSearchButtonEnabled()).toBe(true);

    await homePage.clickSearchButton();

    const validationError = homePage.getDestinationValidationLocator();
    await expect(validationError).toBeVisible();
    await expect(validationError).toHaveText(
      HOTEL_SEARCH_TEST_DATA.negativeCases.emptyDestinationError,
    );
    await expect(page).not.toHaveURL(/\/search\/hotels/);
  });

  test('GHA_NEG_002: Verify rate-limit guardrail aborts immediately on HTTP 429', async ({
    page,
    rateLimitGuard,
  }) => {
    const syntheticUrl = 'http://127.0.0.1:4173/simulated-rate-limit-check';
    await page.route(syntheticUrl, async (route) => {
      await route.fulfill({
        status: 429,
        contentType: 'text/plain',
        headers: { 'retry-after': '60' },
        body: 'Too Many Requests',
      });
    });

    await page.goto(syntheticUrl);

    let caughtError: unknown;
    try {
      rateLimitGuard.assertHealthy();
    } catch (err) {
      caughtError = err;
    }

    expect(caughtError).toBeInstanceOf(RateLimitOrBotProtectionError);
    expect((caughtError as Error).message).toContain('HTTP 429');

    // Clear synthetic violation so fixture teardown completes cleanly
    rateLimitGuard.reset();
  });

  test('GHA_NEG_003: Verify unknown destination produces a clear no-results outcome', async ({
    page,
    homePage,
    searchResultsPage,
  }) => {
    await homePage.goto();
    await homePage.enterDestinationQuery(
      HOTEL_SEARCH_TEST_DATA.negativeCases.unknownDestinationQuery,
    );
    await homePage.submitSearch();
    await searchResultsPage.waitForResultsLoaded(false);

    const params = searchResultsPage.getSearchQueryParams();
    expect(params.get('keyword')).toBe(
      HOTEL_SEARCH_TEST_DATA.negativeCases.unknownDestinationQuery,
    );
    await expect(page).toHaveURL(/\/search\/hotels/);

    await expect(searchResultsPage.getNoResultsHeadingLocator()).toBeVisible();
    await expect(searchResultsPage.getNoResultsHeadingLocator()).toHaveText(
      'We couldn’t find any hotels matching your search criteria.',
    );
    expect(await searchResultsPage.getVisibleCardCount()).toBe(0);
  });
});
