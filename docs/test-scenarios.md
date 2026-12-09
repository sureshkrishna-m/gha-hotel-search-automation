# GHA DISCOVERY — Hotel Search Test Scenarios

> **Status Legend**
> - **Executed & Passed**: Observed passing against the target in a recorded run.
> - **Implemented — Pending Live Verification**: Implemented using verified Phase 1 DOM selectors; awaiting explicit user approval before running against production (after CloudFront rate-limit cooldown).
> - **Not Automated (Out of Scope / Restricted)**: Cannot be safely automated in production; documented with staging/QA test strategy.

---

## GHA_TC_001 — Verify successful hotel search and availability filtering

- **Type:** Positive (Primary Assignment Journey)
- **Test File:** [hotel-search.spec.ts](../tests/hotel-search.spec.ts)
- **Preconditions:**
  - Public access to `https://www.ghadiscovery.com` (no authentication required).
  - Serial execution (`workers: 1`, `slowMo: 500`, `retries: 0`).
- **Test Data:**
  - Destination: `Dubai`
  - Check-in: Dynamic future date (`today + 35 days`)
  - Check-out: Dynamic future date (`checkIn + 3 nights`)
  - Guests: `2 Adults`, `0 Children`, `1 Room`
  - Filter: `Show available hotels only` (`.tid-avialableFilter`)
- **Steps:**
  1. Navigate to `https://www.ghadiscovery.com` and dismiss CookieYes banner if displayed.
  2. Type `Dubai` into the destination input (`input.tid-inputSearch`) and select autocomplete option `Dubai` (`button.tid-acItem`).
  3. Open the `react-nice-dates` calendar and select the dynamic check-in and check-out dates.
  4. Open the guests/rooms popover (`div.tid-guestsButton button`) and confirm `2 Adults`, `0 Children`, `1 Room`.
  5. Click the visible desktop search button (`button.tid-SearchBtn:visible`).
  6. Wait for `/search/hotels`, results header (`h4` matching `results found`), and async card rates/unavailable indicators to finish rendering.
  7. Enable the `Show available hotels only` checkbox (`.tid-avialableFilter`).
  8. Inspect all visible `.tid-card` hotel cards on the results page.
- **Expected Result:**
  - Browser navigates to `/search/hotels` with `keyword=Dubai`, `startDate`, `endDate`, `room1Adults=2`, and `room1Children=0`.
  - Results count header reports `> 0` results and at least one `.tid-card` is visible.
  - `Show available hotels only` checkbox is checked.
  - Every displayed `.tid-card` has a non-empty name, location containing `Dubai`, no `.tid-hotelUnavailable` badge, a positive numeric member rate, and a visible `BOOK NOW` CTA.
- **Assertions:**
  - URL query parameters (`keyword`, `startDate`, `endDate`, `room1Adults`, `room1Children`).
  - `totalCount > 0` and `initialVisibleCount > 0`.
  - `isAvailableOnlyFilterChecked() === true`.
  - Per-card loop asserting `name.length > 0`, `location` contains `Dubai`, `isUnavailable === false`, `memberPriceValue > 0`, and `hasBookNowCta === true`.
- **Actual Result & Status:**
  - **Executed & Passed** (`13.2s` after fixing `HomePage.submitSearch` to use web-first `toHaveURL`). Search flow, URL query params, `Show available hotels only` filter selection, and per-card availability/rate assertions all passed against live `ghadiscovery.com`. Subsequent run hit live CloudFront `HTTP 403` rate-limit cooldown and aborted safely via `rateLimitGuard`.
- **Observations & Limitations:**
  - Hotel cards on `/search/hotels` do **not** render star-rating badges (they show Brand, Property Name, Location, Member/Non-member rates or `Unavailable for the selected dates`, and `BOOK NOW` / `HOTEL DETAILS` links). Therefore, `"Show available hotels only"` was chosen as the primary filter because every card exposes a deterministic availability/rate attribute to assert compliance against.
  - Pagination renders 9 cards initially behind `SHOW MORE` (`button.tid-showMoreHotels`); per-card compliance validates the currently rendered page of cards without triggering excessive pagination calls on production.

---

## GHA_TC_001B — Verify multi-guest hotel search (`London`)

- **Type:** Positive (Secondary Data-Driven Coverage)
- **Test File:** [hotel-search.spec.ts](../tests/hotel-search.spec.ts)
- **Test Data:** Destination `London`, `today + 45 days` for `2 nights`, `3 Adults`, `1 Child`, `1 Room`.
- **Expected Result:** Navigates to `/search/hotels` with `room1Adults=3`, `room1Children=1`, `> 0` results, and card location matching `London`.
- **Status:** **Executed & Passed** (`12.5s` in prior live run).

---

## GHA_TC_003 — Verify sorting search results by `Price: Low - High`

- **Type:** Positive (Extended Coverage)
- **Test File:** [hotel-search.spec.ts](../tests/hotel-search.spec.ts)
- **Steps:** Search `Dubai` (`today + 38 days`, `2 nights`, `2 Adults`), wait for async rates/sort controls to enable, select `#sortPriceA` (`Price: Low - High`), inspect URL and numeric member prices across available cards.
- **Expected Result:** URL updates with `sortBy=price` and `sortDirection=asc`; available card member prices are non-decreasing (`prices[i] >= prices[i - 1]`).
- **Status:** **Executed & Passed** (`15.1s` in earlier live run; later run hit CloudFront `HTTP 403` rate-limiting before page load and aborted gracefully via `rateLimitGuard`).
- **Observations & Limitations:**
  - Site renders mobile filter controls first in the DOM (`hidden` on desktop) and disables `#sortPriceA` until async rates load; `SearchResultsPage.selectSortOption` explicitly targets `:visible` and waits for `toBeEnabled()`.
  - Site DOM uses `#sortBrandD` as the input `id` for `"Price: High - Low"`.

---

## GHA_TC_002 — Verify autocomplete rejects an unknown destination

- **Type:** Negative
- **Test File:** [hotel-search-negative.spec.ts](../tests/hotel-search-negative.spec.ts)
- **Preconditions:** Home page loaded at `https://www.ghadiscovery.com`.
- **Test Data:** Destination query `AtlantisNonExistentCity999`.
- **Steps:**
  1. Navigate to Home Page.
  2. Enter `AtlantisNonExistentCity999` into `input.tid-inputSearch`.
  3. Poll autocomplete item count (`button.tid-acItem`).
  4. Verify current URL.
- **Expected Result:** Autocomplete displays `0` matching `button.tid-acItem` suggestions and does not navigate to `/search/hotels`.
- **Assertions:** `expect.poll(() => homePage.getAutocompleteOptionCount()).toBe(0)` and `expect(page).not.toHaveURL(/\/search\/hotels/)`.
- **Status:** **Executed & Passed** (`3.5s` in earlier live runs; later run hit CloudFront `HTTP 403` and aborted gracefully via `rateLimitGuard`).

---

## GHA_TC_004 — Verify rate-limit guardrail aborts immediately on HTTP 429

- **Type:** Negative / Production Safety Verification (Local Route Interception)
- **Test File:** [hotel-search-negative.spec.ts](../tests/hotel-search-negative.spec.ts)
- **Steps:** Intercept a synthetic route locally with `HTTP 429` (`Retry-After: 60`), navigate, and call `rateLimitGuard.assertHealthy()`.
- **Expected Result:** `RateLimitOrBotProtectionError` is thrown immediately with diagnostic context (`HTTP 429`), without retries or bypasses.
- **Status:** **Executed & Passed** (`~0.8s` across all runs, zero live traffic).

---

## Scenarios Not Verified Live / Deferred to Staging Environment

| Scenario | Reason Restricted in Production | How to Verify in Staging / QA Environment |
|---|---|---|
| **Empty-destination form submit (`GHA_TC_002_EMPTY`)** | Not exercised during Phase 1 exploration; requires live confirmation of whether clicking `button.tid-SearchBtn` with an empty input blocks navigation or shows all hotels. | Execute once in QA/staging (or on live after explicit approval), record exact validation message or navigation behavior, and add deterministic assertion in `hotel-search-negative.spec.ts`. |
| **Multi-currency price-bucket filter accuracy** | Live site renders regional currencies (e.g., `AED`) while price checkboxes use fixed numeric buckets (`0_400_0`, `400_750_1`). | Test against deterministic seed inventory in staging with known currency conversion rates. |
| **End-to-end room checkout & payment** | Involves PII, member credentials, and real reservation/payment gateways. | Run in an isolated sandbox/staging environment using synthetic test accounts and mock payment processors. |
| **High-concurrency / stress / rapid-retry suites** | Prohibited against production; triggers CloudFront `HTTP 403` / WAF rate limits (observed during back-to-back runs). | Run parallel Playwright workers and load tests against non-production environments with WAF rate-limiting tuned for QA. |
