import { test as base, expect } from '@playwright/test';
import { HomePage } from '../pages/HomePage';
import { SearchResultsPage } from '../pages/SearchResultsPage';
import { attachRateLimitGuard, RateLimitGuardHandle } from '../utils/rateLimitGuard';

export interface FrameworkFixtures {
  rateLimitGuard: RateLimitGuardHandle;
  homePage: HomePage;
  searchResultsPage: SearchResultsPage;
}

export const test = base.extend<FrameworkFixtures>({
  rateLimitGuard: async ({ page }, use, testInfo) => {
    const guard = attachRateLimitGuard(page, testInfo);
    await use(guard);
    try {
      guard.assertHealthy();
    } finally {
      guard.dispose();
    }
  },

  homePage: async ({ page, rateLimitGuard }, use) => {
    await use(new HomePage(page, rateLimitGuard));
  },

  searchResultsPage: async ({ page, rateLimitGuard }, use) => {
    await use(new SearchResultsPage(page, rateLimitGuard));
  },
});

export { expect };
