import { expect, Locator, Page } from '@playwright/test';
import { assertTestTargetAllowed, environment } from '../config/environment';
import { RateLimitGuardHandle } from '../utils/rateLimitGuard';

export abstract class BasePage {
  protected readonly page: Page;
  protected readonly guard?: RateLimitGuardHandle;
  private readonly cookieAcceptButton: Locator;

  constructor(page: Page, guard?: RateLimitGuardHandle) {
    this.page = page;
    this.guard = guard;
    this.cookieAcceptButton = page
      .locator(
        '.cky-consent-container [data-cky-tag="accept-button"], button[data-cky-tag="accept-button"]',
      )
      .first();
  }

  /**
   * Navigates to a relative or absolute URL while guarding against rate limits and bot walls.
   */
  protected async navigateTo(path: string): Promise<void> {
    assertTestTargetAllowed(new URL(path, environment.baseUrl).toString());
    await this.runGuarded(this.page.goto(path, { waitUntil: 'domcontentloaded' }));
    if (this.guard) {
      await this.guard.checkPageForChallenge();
    }
  }

  /**
   * Dismisses the CookieYes banner when present (e.g., EU/GDPR regions).
   */
  async dismissCookieBannerIfPresent(): Promise<void> {
    const isVisible = await this.cookieAcceptButton.isVisible();
    if (isVisible) {
      await this.cookieAcceptButton.click();
      await expect(this.cookieAcceptButton).toBeHidden();
    }
  }

  /**
   * Runs an async Playwright operation with rate-limit guard protection if attached.
   */
  protected async runGuarded<T>(operation: Promise<T>): Promise<T> {
    if (!this.guard) {
      return operation;
    }
    const result = await this.guard.guardAction(operation);
    this.guard.assertHealthy();
    return result;
  }
}
