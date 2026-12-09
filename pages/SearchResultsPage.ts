import { expect, Locator, Page } from '@playwright/test';
import { RateLimitGuardHandle } from '../utils/rateLimitGuard';
import { BasePage } from './BasePage';

export type SortOption =
  | 'distance'
  | 'distanceCityCentre'
  | 'priceLowToHigh'
  | 'priceHighToLow'
  | 'brand';

export interface HotelCardSummary {
  name: string;
  brand: string;
  location: string;
  isUnavailable: boolean;
  memberPriceText: string | null;
  memberPriceValue: number | null;
  hasBookNowCta: boolean;
}

const SORT_INPUT_SELECTOR_MAP: Record<SortOption, string> = {
  distance: '#sortDistance',
  distanceCityCentre: '#sortDistanceCityCentre',
  priceLowToHigh: '#sortPriceA',
  // Site uses #sortBrandD for "Price: High - Low"
  priceHighToLow: '#sortBrandD',
  brand: '#sortBrand',
};

export class SearchResultsPage extends BasePage {
  private readonly resultsCountHeader: Locator;
  private readonly hotelCards: Locator;
  private readonly showMoreButton: Locator;
  private readonly listViewButton: Locator;
  private readonly cardViewButton: Locator;
  private readonly availableOnlyLabel: Locator;
  private readonly availableOnlyCheckbox: Locator;

  constructor(page: Page, guard?: RateLimitGuardHandle) {
    super(page, guard);

    this.resultsCountHeader = page.locator('h4').filter({ hasText: /results?\s+found/i }).first();
    this.hotelCards = page.locator('.tid-card');
    this.showMoreButton = page.locator('button.tid-showMoreHotels');
    this.listViewButton = page.locator('button:has(.tid-listIcon)');
    this.cardViewButton = page.locator('button:has(.tid-gridIcon)');
    // Note: site class uses spelling "tid-avialableFilter"
    this.availableOnlyLabel = page.locator('.tid-avialableFilter label:visible').first();
    this.availableOnlyCheckbox = this.availableOnlyLabel.locator('input[type="checkbox"]');
  }

  /**
   * Waits for the search results page (and async card rates/availability) to settle,
   * and verifies no rate-limit/bot challenge occurred.
   */
  async waitForResultsLoaded(expectCards: boolean = true): Promise<void> {
    const checks: Promise<unknown>[] = [
      expect(this.page).toHaveURL(/\/search\/hotels/),
      expect(this.resultsCountHeader).toBeVisible(),
    ];

    if (expectCards) {
      const firstCard = this.hotelCards.first();
      const firstCardRateOrUnavailable = firstCard
        .locator('.CardPricesWapper h5, .tid-hotelUnavailable')
        .first();
      checks.push(expect(firstCard).toBeVisible());
      checks.push(expect(firstCardRateOrUnavailable).toBeVisible());
    }

    await this.runGuarded(Promise.all(checks));
    if (this.guard) {
      await this.guard.checkPageForChallenge();
    }
  }

  getResultsHeaderLocator(): Locator {
    return this.resultsCountHeader;
  }

  /**
   * Returns URL search parameters from the current results page URL.
   */
  getSearchQueryParams(): URLSearchParams {
    return new URL(this.page.url()).searchParams;
  }

  /**
   * Parses the integer count from the results header (e.g., "39 results found" -> 39).
   */
  async getTotalResultsCount(): Promise<number> {
    await expect(this.resultsCountHeader).toBeVisible();
    const text = (await this.resultsCountHeader.innerText()).trim();
    const match = text.match(/(\d+)/);
    if (!match) {
      throw new Error(`Could not extract numeric count from results header: "${text}"`);
    }
    return Number(match[1]);
  }

  /**
   * Returns the number of currently rendered hotel cards in the DOM.
   */
  async getVisibleCardCount(): Promise<number> {
    return this.hotelCards.count();
  }

  /**
   * Extracts structured details from the hotel card at the given zero-based index.
   */
  async getHotelCardSummary(index: number): Promise<HotelCardSummary> {
    const card = this.hotelCards.nth(index);
    await expect(card).toBeVisible();

    const nameLocator = card.locator('a.font-IvyModeRegular').first();
    const brandLocator = card.locator('a.uppercase').first();
    const locationLocator = card.locator('div:has(> a.font-IvyModeRegular) + span').first();
    const unavailableBadge = card.locator('.tid-hotelUnavailable');
    const memberPriceHeading = card.locator('.CardPricesWapper h5').first();
    const bookNowLink = card.getByRole('link', { name: /book now/i }).first();

    const name = (await nameLocator.innerText()).trim();
    const brand = (await brandLocator.isVisible().catch(() => false))
      ? (await brandLocator.innerText()).trim()
      : '';
    const location = (await locationLocator.isVisible().catch(() => false))
      ? (await locationLocator.innerText()).trim()
      : '';
    const isUnavailable = await unavailableBadge.isVisible().catch(() => false);
    const hasBookNowCta = await bookNowLink.isVisible().catch(() => false);

    let memberPriceText: string | null = null;
    let memberPriceValue: number | null = null;

    if (!isUnavailable && (await memberPriceHeading.isVisible().catch(() => false))) {
      memberPriceText = (await memberPriceHeading.innerText()).trim();
      const numericString = memberPriceText.replace(/[^\d.]/g, '');
      memberPriceValue = numericString ? Number(numericString) : null;
    }

    return {
      name,
      brand,
      location,
      isUnavailable,
      memberPriceText,
      memberPriceValue,
      hasBookNowCta,
    };
  }

  /**
   * Collects summaries for all currently rendered hotel cards on the page.
   */
  async getAllVisibleCardSummaries(): Promise<HotelCardSummary[]> {
    const count = await this.getVisibleCardCount();
    const summaries: HotelCardSummary[] = [];
    for (let i = 0; i < count; i++) {
      summaries.push(await this.getHotelCardSummary(i));
    }
    return summaries;
  }

  /**
   * Sets the "Show available hotels only" filter checkbox to the desired state
   * and waits for the filtered hotel list to settle.
   */
  async setAvailableOnlyFilter(enabled: boolean): Promise<void> {
    await expect(this.availableOnlyLabel).toBeVisible();
    await expect(this.availableOnlyCheckbox).toBeEnabled();

    const currentlyChecked = await this.availableOnlyCheckbox.isChecked();
    if (currentlyChecked !== enabled) {
      await this.availableOnlyLabel.click();
    }

    if (enabled) {
      await expect(this.availableOnlyCheckbox).toBeChecked();
      await expect(this.page.locator('.tid-card .tid-hotelUnavailable')).toHaveCount(0);
    } else {
      await expect(this.availableOnlyCheckbox).not.toBeChecked();
    }

    if (this.guard) {
      this.guard.assertHealthy();
    }
  }

  async isAvailableOnlyFilterChecked(): Promise<boolean> {
    return this.availableOnlyCheckbox.isChecked();
  }

  /**
   * Applies the requested sort radio option and waits for the selection to activate.
   */
  async selectSortOption(option: SortOption): Promise<void> {
    const inputSelector = SORT_INPUT_SELECTOR_MAP[option];
    const sortLabel = this.page.locator(`label:has(${inputSelector}):visible`).first();
    const sortInput = sortLabel.locator(inputSelector);

    await expect(sortLabel).toBeVisible();
    await expect(sortInput).toBeEnabled();
    await sortLabel.click();
    await expect(sortInput).toBeChecked();

    if (this.guard) {
      this.guard.assertHealthy();
    }
  }

  /**
   * Collects numeric member prices for all currently rendered available hotel cards.
   */
  async getAvailableMemberPrices(): Promise<number[]> {
    const summaries = await this.getAllVisibleCardSummaries();
    return summaries
      .filter((card) => !card.isUnavailable && card.memberPriceValue !== null)
      .map((card) => card.memberPriceValue!);
  }

  async switchToListView(): Promise<void> {
    await expect(this.listViewButton).toBeVisible();
    await this.listViewButton.click();
  }

  async switchToCardView(): Promise<void> {
    await expect(this.cardViewButton).toBeVisible();
    await this.cardViewButton.click();
  }

  async clickShowMoreIfAvailable(): Promise<boolean> {
    const isVisible = await this.showMoreButton.isVisible().catch(() => false);
    if (!isVisible) {
      return false;
    }

    const previousCount = await this.getVisibleCardCount();
    await this.showMoreButton.click();
    await expect.poll(() => this.hotelCards.count()).toBeGreaterThan(previousCount);
    return true;
  }
}
