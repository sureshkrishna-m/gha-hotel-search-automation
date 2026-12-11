import { expect, Locator, Page } from '@playwright/test';
import {
  getMonthDifference,
  parseCalendarHeader,
  StayDateRange,
} from '../utils/dateHelper';
import { RateLimitGuardHandle } from '../utils/rateLimitGuard';
import { BasePage } from './BasePage';

export interface GuestConfiguration {
  adults: number;
  children: number;
  rooms: number;
}

export class HomePage extends BasePage {
  private readonly searchForm: Locator;
  private readonly destinationInput: Locator;
  private readonly autocompleteContainer: Locator;
  private readonly autocompleteItems: Locator;

  private readonly checkInInput: Locator;
  private readonly checkOutInput: Locator;
  private readonly calendarPopover: Locator;
  private readonly calendarCurrentMonth: Locator;
  private readonly calendarNextMonthButton: Locator;
  private readonly calendarPrevMonthButton: Locator;
  private readonly selectableCalendarDays: Locator;

  private readonly guestsTriggerButton: Locator;
  private readonly roomsContainer: Locator;
  private readonly roomRows: Locator;
  private readonly addRoomButton: Locator;

  private readonly searchButton: Locator;
  private readonly destinationValidationError: Locator;

  constructor(page: Page, guard?: RateLimitGuardHandle) {
    super(page, guard);

    this.searchForm = page.locator('form:has(.tid-inputSearch)').first();
    this.destinationInput = this.searchForm.locator('input.tid-inputSearch');
    this.autocompleteContainer = page.locator('.autocompleteSuggestionsContainer');
    this.autocompleteItems = this.autocompleteContainer.locator('button.tid-acItem');

    this.checkInInput = this.searchForm.locator('input.tid-startingDate');
    this.checkOutInput = this.searchForm.locator('input.tid-endingDate');
    this.calendarPopover = this.searchForm.locator('.nice-dates-popover');
    this.calendarCurrentMonth = this.calendarPopover.locator('.nice-dates-navigation_current');
    this.calendarNextMonthButton = this.calendarPopover.locator('a.nice-dates-navigation_next');
    this.calendarPrevMonthButton = this.calendarPopover.locator('a.nice-dates-navigation_previous');
    this.selectableCalendarDays = this.calendarPopover.locator(
      '.nice-dates-day:not(.-outside):not(.-disabled)',
    );

    this.guestsTriggerButton = this.searchForm.locator('div.tid-guestsButton button');
    this.roomsContainer = this.searchForm.locator('div.tid-RoomsContainer');
    this.roomRows = this.roomsContainer.locator('ul[class*="rooms_rooms"] > li[class*="rooms_rooms"]');
    this.addRoomButton = this.roomsContainer.locator('button.tid-addRoomBtn');

    this.searchButton = this.searchForm.locator('button.tid-SearchBtn:visible').first();
    this.destinationValidationError = this.searchForm
      .locator('p')
      .filter({ hasText: /Please enter a city, country, brand or hotel to start searching\./i })
      .first();
  }

  /**
   * Navigates to the GHA DISCOVERY home page, dismisses conditional cookie consent,
   * and verifies the hotel search widget is ready.
   */
  async goto(): Promise<void> {
    await this.navigateTo('/');
    await expect(this.destinationInput).toBeVisible();
    await this.dismissCookieBannerIfPresent();
  }

  /**
   * Types a destination query and selects the matching autocomplete suggestion.
   */
  async selectDestination(query: string, suggestionText: string = query): Promise<void> {
    await this.destinationInput.click();
    await this.destinationInput.fill(query);

    await this.runGuarded(expect(this.autocompleteContainer).toBeVisible());

    const exactValueMatch = this.autocompleteContainer
      .locator(`button.tid-acItem[value="${suggestionText}"]`)
      .first();
    const textMatch = this.autocompleteItems.filter({ hasText: suggestionText }).first();

    if ((await exactValueMatch.count()) > 0) {
      await expect(exactValueMatch).toBeVisible();
      await exactValueMatch.click();
    } else {
      await expect(textMatch).toBeVisible();
      await textMatch.click();
    }

    await expect(this.destinationInput).toHaveValue(new RegExp(suggestionText, 'i'));
  }

  async getDestinationValue(): Promise<string> {
    return this.destinationInput.inputValue();
  }

  async enterDestinationQuery(query: string): Promise<void> {
    await this.destinationInput.click();
    await this.destinationInput.fill(query);
    await expect(this.destinationInput).toHaveValue(query);
  }

  async getCheckInDateValue(): Promise<string> {
    return this.checkInInput.inputValue();
  }

  async getCheckOutDateValue(): Promise<string> {
    return this.checkOutInput.inputValue();
  }

  async isSearchButtonEnabled(): Promise<boolean> {
    return this.searchButton.isEnabled();
  }

  getDestinationValidationLocator(): Locator {
    return this.destinationValidationError;
  }

  /**
   * Opens the react-nice-dates calendar and selects check-in and check-out dates.
   */
  async selectDates(dateRange: StayDateRange): Promise<void> {
    await this.checkInInput.click();
    await expect(this.calendarPopover).toHaveClass(/-open/);

    await this.navigateCalendarToMonth(dateRange.checkIn);
    await this.clickDayCell(dateRange.checkIn.getDate());

    const stillOpen = await this.calendarPopover.evaluate((el) =>
      el.classList.contains('-open'),
    );

    if (!stillOpen) {
      await this.checkOutInput.click();
      await expect(this.calendarPopover).toHaveClass(/-open/);
    }

    await this.navigateCalendarToMonth(dateRange.checkOut);
    await this.clickDayCell(dateRange.checkOut.getDate());

    await expect(this.calendarPopover).not.toHaveClass(/-open/);
  }

  private async navigateCalendarToMonth(targetDate: Date): Promise<void> {
    const maxSteps = 24;
    for (let step = 0; step < maxSteps; step++) {
      const headerText = (await this.calendarCurrentMonth.innerText()).trim();
      const displayed = parseCalendarHeader(headerText);
      const monthDiff = getMonthDifference(displayed, targetDate);

      if (monthDiff === 0) {
        return;
      }

      if (monthDiff > 0) {
        await this.calendarNextMonthButton.click();
      } else {
        const isPrevDisabled = await this.calendarPrevMonthButton.evaluate((el) =>
          el.classList.contains('-disabled'),
        );
        if (isPrevDisabled) {
          throw new Error(
            `Cannot navigate backward from "${headerText}" to reach ${targetDate.toDateString()}`,
          );
        }
        await this.calendarPrevMonthButton.click();
      }
    }

    throw new Error(
      `Exceeded ${maxSteps} calendar month transitions trying to reach ${targetDate.toDateString()}`,
    );
  }

  private async clickDayCell(dayOfMonth: number): Promise<void> {
    const dayRegex = new RegExp(`^${dayOfMonth}$`);
    const targetDay = this.selectableCalendarDays
      .filter({
        // Playwright resolves `has:` relative to the outer locator, so using `page.locator` avoids nesting `.nice-dates-popover` inside `.nice-dates-day`
        has: this.page.locator('.nice-dates-day_date', { hasText: dayRegex }),
      })
      .first();

    await expect(targetDay).toBeVisible();
    await targetDay.click();
  }

  /**
   * Configures guest counts in the currently supported single-room search form.
   */
  async configureGuests(config: GuestConfiguration): Promise<void> {
    if (
      !Number.isInteger(config.rooms) ||
      config.rooms !== 1 ||
      !Number.isInteger(config.adults) ||
      !Number.isInteger(config.children) ||
      config.adults < 1 ||
      config.children < 0
    ) {
      throw new Error(
        `Guest configuration must contain one room, at least one adult, and a non-negative integer child count: ${JSON.stringify(config)}`,
      );
    }

    await this.guestsTriggerButton.click();
    await expect(this.roomsContainer).toBeVisible();

    const currentRoomCount = await this.roomRows.count();
    if (currentRoomCount > config.rooms) {
      throw new Error(
        `Cannot configure ${config.rooms} room(s) when the form currently contains ${currentRoomCount}`,
      );
    }

    while ((await this.roomRows.count()) < config.rooms) {
      await this.addRoomButton.click();
    }

    const firstRoom = this.roomRows.first();
    const adultsNudger = firstRoom.locator(
      'div[class*="rooms_nudger__"]:not([class*="rooms_nudgerChildren"])',
    );
    const childrenNudger = firstRoom.locator('div[class*="rooms_nudgerChildren__"]');

    await this.setNudgerValue(adultsNudger, config.adults);
    await this.setNudgerValue(childrenNudger, config.children);

    await this.guestsTriggerButton.click();
    await expect(this.roomsContainer).toBeHidden();
  }

  private async setNudgerValue(nudger: Locator, targetValue: number): Promise<void> {
    const countSpan = nudger.locator('span').filter({ hasText: /^\d+$/ }).first();
    const minusButton = nudger.locator('button').first();
    const plusButton = nudger.locator('button').last();

    const maxAdjustments = 20;
    for (let i = 0; i < maxAdjustments; i++) {
      const rawText = (await countSpan.innerText()).trim();
      const currentValue = Number(rawText);
      if (Number.isNaN(currentValue)) {
        throw new Error(`Expected numeric nudger count, received: "${rawText}"`);
      }
      if (currentValue === targetValue) {
        return;
      }
      if (currentValue < targetValue) {
        await expect(plusButton).toBeEnabled();
        await plusButton.click();
      } else {
        await expect(minusButton).toBeEnabled();
        await minusButton.click();
      }
    }

    throw new Error(`Failed to set nudger value to ${targetValue} within ${maxAdjustments} clicks`);
  }

  /**
   * Submits the hotel search form and waits for navigation to the Search Results page.
   */
  async submitSearch(): Promise<void> {
    await expect(this.searchButton).toBeVisible();
    await expect(this.searchButton).toBeEnabled();

    await this.searchButton.click();
    await this.runGuarded(expect(this.page).toHaveURL(/\/search\/hotels/));
    if (this.guard) {
      await this.guard.checkPageForChallenge();
    }
  }

  /**
   * Clicks the search button without expecting navigation (for negative validation checks).
   */
  async clickSearchButton(): Promise<void> {
    await expect(this.searchButton).toBeVisible();
    await this.searchButton.click();
    if (this.guard) {
      this.guard.assertHealthy();
    }
  }

  /**
   * Executes the full home page hotel search flow end-to-end.
   */
  async searchHotels(params: {
    destinationQuery: string;
    suggestionText?: string;
    dateRange: StayDateRange;
    guests: GuestConfiguration;
  }): Promise<void> {
    await this.selectDestination(params.destinationQuery, params.suggestionText);
    await this.selectDates(params.dateRange);
    await this.configureGuests(params.guests);
    await this.submitSearch();
  }
}
