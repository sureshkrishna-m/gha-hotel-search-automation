import { expect, test } from '../fixtures/test-fixtures';
import { HOTEL_SEARCH_TEST_DATA } from '../test-data/hotel-search-data';
import { getStayDateRange } from '../utils/dateHelper';

test.describe('GHA DISCOVERY Hotel Search — Positive Scenarios', () => {
  test('GHA_TC_001: Verify successful hotel search and availability filtering', async ({
    homePage,
    searchResultsPage,
  }) => {
    const scenario = HOTEL_SEARCH_TEST_DATA.primarySearchAndFilterCase;
    const dateRange = getStayDateRange(scenario.checkInOffsetDays, scenario.stayNights);

    await homePage.goto();
    await homePage.searchHotels({
      destinationQuery: scenario.destinationQuery,
      suggestionText: scenario.suggestionText,
      dateRange,
      guests: scenario.guests,
    });

    await searchResultsPage.waitForResultsLoaded();

    // Validate URL query parameters match search criteria
    const params = searchResultsPage.getSearchQueryParams();
    expect(params.get('keyword')?.toLowerCase()).toContain(
      scenario.expectedUrlKeyword.toLowerCase(),
    );
    expect(params.get('startDate')).toBe(dateRange.checkInIso);
    expect(params.get('endDate')).toBe(dateRange.checkOutIso);
    expect(params.get('room1Adults')).toBe(String(scenario.guests.adults));
    expect(params.get('room1Children')).toBe(String(scenario.guests.children));

    // Validate results header and initial rendered hotel cards
    const totalCount = await searchResultsPage.getTotalResultsCount();
    expect(totalCount).toBeGreaterThan(0);

    const initialVisibleCount = await searchResultsPage.getVisibleCardCount();
    expect(initialVisibleCount).toBeGreaterThan(0);

    // Apply "Show available hotels only" filter and verify actual hotel card compliance
    await searchResultsPage.setAvailableOnlyFilter(scenario.applyAvailableOnlyFilter);
    expect(await searchResultsPage.isAvailableOnlyFilterChecked()).toBe(true);

    const filteredCards = await searchResultsPage.getAllVisibleCardSummaries();
    expect(filteredCards.length).toBeGreaterThan(0);

    for (const card of filteredCards) {
      expect(card.name.length).toBeGreaterThan(0);
      expect(card.location.toLowerCase()).toContain(
        scenario.expectedLocationFragment.toLowerCase(),
      );
      expect(card.isUnavailable).toBe(false);
      expect(card.memberPriceValue).not.toBeNull();
      expect(card.memberPriceValue!).toBeGreaterThan(0);
      expect(card.hasBookNowCta).toBe(true);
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

      const params = searchResultsPage.getSearchQueryParams();
      expect(params.get('keyword')?.toLowerCase()).toContain(
        scenario.expectedUrlKeyword.toLowerCase(),
      );
      expect(params.get('startDate')).toBe(dateRange.checkInIso);
      expect(params.get('endDate')).toBe(dateRange.checkOutIso);
      expect(params.get('room1Adults')).toBe(String(scenario.guests.adults));
      expect(params.get('room1Children')).toBe(String(scenario.guests.children));

      expect(await searchResultsPage.getTotalResultsCount()).toBeGreaterThan(0);
      expect(await searchResultsPage.getVisibleCardCount()).toBeGreaterThan(0);

      const firstCard = await searchResultsPage.getHotelCardSummary(0);
      expect(firstCard.name.length).toBeGreaterThan(0);
      expect(firstCard.location.toLowerCase()).toContain(
        scenario.expectedLocationFragment.toLowerCase(),
      );
      if (!firstCard.isUnavailable) {
        expect(firstCard.memberPriceValue).not.toBeNull();
        expect(firstCard.memberPriceValue!).toBeGreaterThan(0);
      }
    });
  }

  test('GHA_TC_003: Verify sorting search results by Price: Low - High', async ({
    page,
    homePage,
    searchResultsPage,
  }) => {
    const scenario = HOTEL_SEARCH_TEST_DATA.sortScenario;
    const dateRange = getStayDateRange(scenario.checkInOffsetDays, scenario.stayNights);

    await homePage.goto();
    await homePage.searchHotels({
      destinationQuery: scenario.destinationQuery,
      suggestionText: scenario.suggestionText,
      dateRange,
      guests: scenario.guests,
    });

    await searchResultsPage.waitForResultsLoaded();
    await searchResultsPage.selectSortOption(scenario.sortOption);

    await expect(page).toHaveURL(/sortBy=price/);
    await expect(page).toHaveURL(/sortDirection=asc/);

    const prices = await searchResultsPage.getAvailableMemberPrices();
    if (prices.length >= 2) {
      for (let i = 1; i < prices.length; i++) {
        expect(prices[i]).toBeGreaterThanOrEqual(prices[i - 1]);
      }
    }
  });
});
