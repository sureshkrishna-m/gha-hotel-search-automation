import { expect, test } from '../fixtures/test-fixtures';
import { HOTEL_SEARCH_TEST_DATA } from '../test-data/hotel-search-data';
import { RateLimitOrBotProtectionError } from '../utils/rateLimitGuard';

test.describe('GHA DISCOVERY Hotel Search — Negative & Safety Scenarios', () => {
  test('GHA_TC_002: Verify autocomplete rejects an unknown destination and prevents invalid search', async ({
    page,
    homePage,
  }) => {
    const invalidQuery = HOTEL_SEARCH_TEST_DATA.negativeCases.unknownDestinationQuery;

    await homePage.goto();
    await homePage.enterDestinationQuery(invalidQuery);

    await expect
      .poll(() => homePage.getAutocompleteOptionCount())
      .toBe(0);

    // Ensure no search results navigation occurred without a valid selection
    await expect(page).not.toHaveURL(/\/search\/hotels/);
  });

  test('GHA_TC_004: Verify rate-limit guardrail aborts immediately on HTTP 429', async ({
    page,
    rateLimitGuard,
  }) => {
    // Intercept an isolated synthetic route locally so we verify the guardrail without hitting live limits
    await page.route('https://www.ghadiscovery.com/simulated-rate-limit-check', async (route) => {
      await route.fulfill({
        status: 429,
        contentType: 'text/plain',
        headers: { 'retry-after': '60' },
        body: 'Too Many Requests',
      });
    });

    await page.goto('https://www.ghadiscovery.com/simulated-rate-limit-check');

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
});
