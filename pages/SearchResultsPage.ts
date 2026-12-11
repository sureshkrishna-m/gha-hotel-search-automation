import { expect, Locator, Page } from '@playwright/test';
import { environment } from '../config/environment';
import { RateLimitGuardHandle } from '../utils/rateLimitGuard';
import { parseDisplayedPrice } from '../utils/priceHelper';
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
  collection: string;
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
  private readonly noResultsHeading: Locator;
  private readonly hotelCards: Locator;
  private readonly showMoreButton: Locator;
  private readonly availableOnlyLabel: Locator;
  private readonly availableOnlyCheckbox: Locator;
  private readonly priceLoadingNotice: Locator;
  private readonly priceSortRadioInput: Locator;

  constructor(page: Page, guard?: RateLimitGuardHandle) {
    super(page, guard);

    this.resultsCountHeader = page.locator('h4').filter({ hasText: /results?\s+found/i }).first();
    this.noResultsHeading = page
      .getByRole('heading', {
        name: 'We couldn’t find any hotels matching your search criteria.',
      })
      .first();
    // Scope to :visible because mobile/alternate-view card duplicates exist hidden in the DOM
    this.hotelCards = page.locator('.tid-card:visible');
    this.showMoreButton = page.locator('button.tid-showMoreHotels');
    // Note: site class uses spelling "tid-avialableFilter"
    this.availableOnlyLabel = page.locator('.tid-avialableFilter label:visible').first();
    this.availableOnlyCheckbox = this.availableOnlyLabel.locator('input[type="checkbox"]');
    this.priceLoadingNotice = page
      .locator('span:visible', {
        hasText: /Sort by price is not available while prices are loading/i,
      })
      .first();
    this.priceSortRadioInput = page.locator('label:has(#sortPriceA):visible #sortPriceA').first();
  }

  /**
   * Waits for the search results page (and async card rates/availability) to settle,
   * and verifies no rate-limit/bot challenge occurred.
   */
  async waitForResultsLoaded(expectCards: boolean = true): Promise<void> {
    const baseChecks: Promise<unknown>[] = [
      expect(this.page).toHaveURL(/\/search\/hotels/),
    ];

    if (expectCards) {
      baseChecks.push(
        expect(this.resultsCountHeader).toBeVisible(),
        expect(this.hotelCards.first()).toBeVisible(),
      );
    } else {
      baseChecks.push(expect(this.noResultsHeading).toBeVisible());
    }

    await this.runGuarded(Promise.all(baseChecks));

    if (expectCards) {
      const rateTimeout = environment.rateHydrationTimeoutMs;
      await this.runGuarded(
        Promise.all([
          expect(this.priceSortRadioInput).toBeEnabled({ timeout: rateTimeout }),
          expect(this.priceLoadingNotice).toBeHidden({ timeout: rateTimeout }),
          expect(
            this.hotelCards.locator('.CardPricesWapper h5, .tid-hotelUnavailable').first(),
          ).toBeVisible({ timeout: rateTimeout }),
        ]),
      );
    }

    if (this.guard) {
      await this.guard.checkPageForChallenge();
    }
  }

  getResultsHeaderLocator(): Locator {
    return this.resultsCountHeader;
  }

  getNoResultsHeadingLocator(): Locator {
    return this.noResultsHeading;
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

  async waitForTotalResultsCount(expectedCount: number): Promise<void> {
    await expect
      .poll(() => this.getTotalResultsCount(), {
        timeout: environment.rateHydrationTimeoutMs,
      })
      .toBe(expectedCount);
  }

  async waitForTotalResultsCountAtMost(maximumCount: number): Promise<void> {
    await expect
      .poll(async () => (await this.getTotalResultsCount()) <= maximumCount, {
        timeout: environment.rateHydrationTimeoutMs,
      })
      .toBe(true);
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
    const collectionLocator = card.locator('span.uppercase.text-white').first();
    const locationLocator = card.locator('div:has(> a.font-IvyModeRegular) + span').first();
    const unavailableBadge = card.locator('.tid-hotelUnavailable');
    const memberPriceHeading = card.locator('.CardPricesWapper h5').first();
    const bookNowLink = card.getByRole('link', { name: /book now/i }).first();

    const name = (await nameLocator.innerText()).trim();
    const brand = (await brandLocator.isVisible())
      ? (await brandLocator.innerText()).trim()
      : '';
    const collection = (await collectionLocator.isVisible())
      ? (await collectionLocator.innerText()).trim()
      : '';
    const location = (await locationLocator.isVisible())
      ? (await locationLocator.innerText()).trim()
      : '';
    const isUnavailable = await unavailableBadge.isVisible();
    const hasBookNowCta = await bookNowLink.isVisible();

    let memberPriceText: string | null = null;
    let memberPriceValue: number | null = null;

    if (!isUnavailable && (await memberPriceHeading.isVisible())) {
      memberPriceText = (await memberPriceHeading.innerText()).trim();
      memberPriceValue = parseDisplayedPrice(memberPriceText);
    }

    return {
      name,
      brand,
      collection,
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
    return Promise.all(
      Array.from({ length: count }, (_unused, index) => this.getHotelCardSummary(index)),
    );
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
      await expect(this.page.locator('.tid-card:visible .tid-hotelUnavailable')).toHaveCount(0);
    } else {
      await expect(this.availableOnlyCheckbox).not.toBeChecked();
    }

    if (this.guard) {
      this.guard.assertHealthy();
    }
  }

  async setHotelCollectionFilter(collection: string): Promise<void> {
    const escapedCollection = collection.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const collectionLabel = this.page
      .locator('label:visible')
      .filter({ hasText: new RegExp(`^\\s*${escapedCollection}\\s*$`, 'i') })
      .first();
    const collectionCheckbox = collectionLabel.locator('input[type="checkbox"]');

    await expect(collectionLabel).toBeVisible();
    await expect(collectionCheckbox).toBeEnabled();

    if (!(await collectionCheckbox.isChecked())) {
      await collectionLabel.click();
    }

    await expect(collectionCheckbox).toBeChecked();
    await expect
      .poll(
        async () => {
          const cards = await this.getAllVisibleCardSummaries();
          return (
            cards.length > 0 &&
            cards.every(
              (card) => card.collection.toLowerCase() === collection.toLowerCase(),
            )
          );
        },
        { timeout: environment.rateHydrationTimeoutMs },
      )
      .toBe(true);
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
    return summaries.flatMap((card) =>
      !card.isUnavailable && card.memberPriceValue !== null ? [card.memberPriceValue] : [],
    );
  }

  async clickShowMoreIfAvailable(): Promise<boolean> {
    const isVisible = await this.showMoreButton.isVisible();
    if (!isVisible) {
      return false;
    }

    const previousCount = await this.getVisibleCardCount();
    await this.showMoreButton.click();
    await expect.poll(() => this.hotelCards.count()).toBeGreaterThan(previousCount);
    return true;
  }
}
