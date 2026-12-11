# GHA DISCOVERY — Hotel Search Test Scenarios

---

## GHA_POS_001 — Verify successful hotel search and availability filtering

- **Type:** Positive (Mandatory Primary Journey)
- **Test File:** [hotel-search.spec.ts](../tests/e2e/hotel-search.spec.ts)
- **Objective:** Validate end-to-end hotel search for a valid destination and dynamic future dates, confirm relevant search results, apply `"Show available hotels only"`, and verify every displayed hotel card complies with the availability business rule.
- **Preconditions:**
  - Public access to `https://www.ghadiscovery.com` (no authentication required).
  - Serial execution (`workers: 1`, `fullyParallel: false`, `retries: 0`, `slowMo: 0` by default).
- **Test Data:**
  - Destination: `Dubai`
  - Check-in: Dynamic future date (`today + 35 days`)
  - Check-out: Dynamic future date (`checkIn + 3 nights`)
  - Guests: `2 Adults`, `0 Children`, `1 Room`
  - Filter: `Show available hotels only` (`.tid-avialableFilter`)
- **Steps:**
  1. Navigate to `https://www.ghadiscovery.com` and dismiss CookieYes banner if displayed.
  2. Type `Dubai` into `input.tid-inputSearch` and select autocomplete option `Dubai` (`button.tid-acItem`).
  3. Open the `react-nice-dates` calendar and select dynamic check-in and check-out dates.
  4. Configure guests/rooms (`2 Adults`, `0 Children`, `1 Room`) and confirm input values match selected destination and dates.
  5. Click the visible desktop search button (`button.tid-SearchBtn:visible`).
  6. Wait for `/search/hotels`, results header (`h4` matching `results found`), and async card rates/unavailable indicators to settle.
  7. Record pre-filter `totalCountBefore` and initial visible card count.
  8. Click the visible `"Show available hotels only"` label (`.tid-avialableFilter label:visible`).
  9. Inspect `totalCountAfter` and every visible `.tid-card:visible` on the page.
- **Expected Outcome:**
  - Selected destination and formatted check-in/check-out inputs reflect chosen values prior to submission.
  - Browser navigates to `/search/hotels` with `keyword=Dubai`, `startDate`, `endDate`, `room1Adults=2`, and `room1Children=0`.
  - `totalCountBefore > 0` and `initialVisibleCount > 0`.
  - Checkbox becomes checked; `totalCountAfter > 0` and `totalCountAfter <= totalCountBefore`.
  - Every displayed `.tid-card:visible` has a non-empty name, location containing `Dubai`, no `.tid-hotelUnavailable` badge, a positive numeric member rate (`memberPriceValue > 0`), and an active `BOOK NOW` link CTA.
- **Assertions:**
  - Input values (`getDestinationValue()`, `getCheckInDateValue()`, `getCheckOutDateValue()`).
  - URL query params (`keyword`, `startDate`, `endDate`, `room1Adults`, `room1Children`).
  - `totalCountBefore > 0`, `initialVisibleCount > 0`, `isAvailableOnlyFilterChecked() === true`, `totalCountAfter <= totalCountBefore`, `totalCountAfter > 0`.
  - Per-card loop asserting `name.length > 0`, `location` contains `Dubai`, `isUnavailable === false`, `memberPriceValue > 0`, and `hasBookNowCta === true`.
- **Observations & Limitations:**
  - Cards do **not** render star ratings; `"Show available hotels only"` is used because availability/rate/CTA state is deterministically exposed on every card.
  - Pagination renders 9 initial cards behind `SHOW MORE` (`button.tid-showMoreHotels`); per-card verification covers currently rendered cards, not the complete result set. Full pagination coverage belongs in staging to avoid extra production traffic.

---

## GHA_POS_002 — Verify `Signature Luxury` hotel collection filtering

- **Type:** Positive
- **Test File:** [hotel-search.spec.ts](../tests/e2e/hotel-search.spec.ts)
- **Objective:** Reuse the `GHA_POS_001` Dubai search parameters, apply the `Signature Luxury` option under Hotel Collections, and verify every rendered filtered hotel card displays that collection text.
- **Test Data:** Same destination, dynamic dates, and guest configuration as `GHA_POS_001`; hotel collection `Signature Luxury`.
- **Steps:**
  1. Search Dubai using the dates and guest configuration from `GHA_POS_001`.
  2. Wait for the results and async card rates to load; record the initial result count.
  3. Select `Signature Luxury` in the Hotel Collections filter.
  4. Wait for rendered cards to match the collection, then inspect every currently visible hotel card.
- **Expected Outcome:** The search URL parameters match `GHA_POS_001`, the post-filter result count is positive, and every currently rendered filtered card visibly contains `Signature Luxury`. The count may legitimately remain unchanged if all matching results were already present.
- **Assertions:** Search query parameters, non-zero pre- and post-filter counts, non-increasing result-count invariant, positive visible-card count, and collection text on every currently rendered card.
---

## GHA_NEG_001 — Verify empty-destination submission shows inline validation error

- **Type:** Negative (Mandatory Scenario — Preferred Option)
- **Test File:** [hotel-search.spec.ts](../tests/e2e/hotel-search.spec.ts) — Negative & Safety Scenarios suite
- **Objective:** Verify that attempting to submit a hotel search without entering/selecting a destination prevents navigation and surfaces the site's inline validation error.
- **Preconditions:**
  - Home page loaded at `https://www.ghadiscovery.com` with destination input empty.
- **Test Data:**
  - Destination: `""` (empty)
  - Expected inline message: `"Please enter a city, country, brand or hotel to start searching."`
- **Steps:**
  1. Navigate to `https://www.ghadiscovery.com` and dismiss CookieYes banner if displayed.
  2. Confirm destination input (`input.tid-inputSearch`) is empty (`""`) and search button (`button.tid-SearchBtn:visible`) is visible and enabled.
  3. Click `button.tid-SearchBtn:visible` without entering a destination.
  4. Inspect the form validation message and browser URL.
- **Expected Outcome:**
  - Search submission is blocked client-side (browser stays on `https://www.ghadiscovery.com/` and does **not** navigate to `/search/hotels`).
  - Inline validation `<p>` displays `"Please enter a city, country, brand or hotel to start searching."`.
- **Assertions:**
  - `expect(homePage.getDestinationValue()).resolves.toBe('')`.
  - `expect(homePage.getDestinationValidationLocator()).toBeVisible()` and `toHaveText(HOTEL_SEARCH_TEST_DATA.negativeCases.emptyDestinationError)`.
  - `expect(page).not.toHaveURL(/\/search\/hotels/)`.
---

## GHA_POS_003 — Verify multi-guest hotel search (`London`)

- **Type:** Positive (Secondary Data-Driven Coverage)
- **Test File:** [hotel-search.spec.ts](../tests/e2e/hotel-search.spec.ts)
- **Objective:** Verify non-default guest and child counts (`3 Adults`, `1 Child`, `1 Room`) propagate cleanly through search submission and results rendering.
- **Preconditions:** Public access to `https://www.ghadiscovery.com`.
- **Test Data:** Destination `London`, `today + 45 days` for `2 nights`, `3 Adults`, `1 Child`, `1 Room`.
- **Steps:** Same search flow as `GHA_POS_001` with `3 Adults` and `1 Child`, without toggling availability filter.
- **Expected Outcome:** Navigates to `/search/hotels` with `room1Adults=3`, `room1Children=1`, `totalCount > 0`, `visibleCount > 0`, and first card matching `London`.
- **Assertions:** URL query params, `totalCount > 0`, `visibleCount > 0`, first card name/location/rate checks.
---

## GHA_POS_004 — Verify sorting search results by `Price: Low - High`

- **Type:** Positive (Extended Coverage)
- **Test File:** [hotel-search.spec.ts](../tests/e2e/hotel-search.spec.ts)
- **Objective:** Verify price-ascending sorting waits for async rate hydration, updates URL sort state, and renders available member rates in non-decreasing order.
- **Preconditions:** Public access to `https://www.ghadiscovery.com`.
- **Test Data:** Destination `Dubai`, `today + 38 days`, `2 nights`, `2 Adults`, `0 Children`, `1 Room`, sort option `priceLowToHigh` (`#sortPriceA`).
- **Steps:**
  1. Search `Dubai` and wait for `/search/hotels` and async rates/sort controls to settle.
  2. Click the visible label for `#sortPriceA` (`Price: Low - High`).
  3. Verify URL sort parameters and collect numeric member prices across visible available cards.
- **Expected Outcome:** `#sortPriceA` becomes checked, URL updates with `sortBy=price` and `sortDirection=asc`, at least 2 priced cards are visible, and `prices[i] >= prices[i - 1]` for every adjacent pair.
- **Assertions:** `toBeChecked()`, `toHaveURL(/sortBy=price/)`, `toHaveURL(/sortDirection=asc/)`, `prices.length >= 2`, pairwise non-decreasing comparison.
- **Observations:**
  - Site renders mobile filter/sort duplicates hidden first in the DOM, disables `#sortPriceA` with `"Sort by price is not available while prices are loading. Please wait."` until async rates load, and uses `#sortBrandD` as the `id` for `"Price: High - Low"`.

---

## GHA_NEG_002 — Verify rate-limit guardrail aborts immediately on HTTP 429

- **Type:** Negative / Production Safety Verification (Local Route Interception)
- **Test File:** [hotel-search.spec.ts](../tests/e2e/hotel-search.spec.ts) — Negative & Safety Scenarios suite
- **Objective:** Verify `rateLimitGuard` detects `HTTP 429` immediately and raises `RateLimitOrBotProtectionError` without retrying or hitting live rate limits.
- **Preconditions:** Local Playwright context with `page.route()` interception.
- **Test Data:** Synthetic route returning `HTTP 429` with `Retry-After: 60`.
- **Steps:**
  1. Register `page.route()` handler returning `HTTP 429`.
  2. Navigate to the intercepted URL.
  3. Call `rateLimitGuard.assertHealthy()` and verify error type and message, then reset synthetic state for clean teardown.
- **Expected Outcome:** `RateLimitOrBotProtectionError` is thrown with `"HTTP 429"` diagnostic context.
---

## GHA_NEG_003 — Verify unknown destination produces a zero-results outcome

- **Type:** Negative
- **Test File:** [hotel-search.spec.ts](../tests/e2e/hotel-search.spec.ts) — Negative & Safety Scenarios suite
- **Objective:** Verify that an unknown destination is submitted without an exception and resolves to a clear zero-results state.
- **Test Data:** Destination `"AtlantisNonExistentCity999"` and no date/guest changes required.
- **Expected Outcome:** The search URL contains the unknown keyword, the page displays `"We couldn’t find any hotels matching your search criteria."`, and no hotel cards are rendered.
- **Assertions:** URL keyword parameter, exact no-results heading text, and zero visible `.tid-card:visible` cards.
- **Preferred Environment:** Staging or QA with controlled search behavior; live production can confirm the observed zero-result behavior at normal user pace.

---

## Evaluated & Deferred to Staging / QA Environment

| Scenario | Live Observation / Reason Deferred | How to Verify in Staging / QA Environment |
|---|---|---|
| **Check-out earlier than check-in (`GHA_NEG_003_DATES`, deferred)** | Confirmed live that `react-nice-dates` applies `span.nice-dates-day.-disabled` (`pointer-events: none`) to past dates and dates earlier than check-in. | Assert `-disabled` class and unchanged `CHECK OUT` input when clicking an earlier date in staging. |
| **Filter clear / uncheck persistence** | Confirmed live that unchecking `"Show available hotels only"` restored `39 results found` and `JA Ocean View Hotel`. | Add post-uncheck restoration assertions in staging without inflating live production request counts. |
| **Multi-currency price buckets & multi-filter combinations** | Price checkboxes (`INR 0 - INR 9,500`, etc.) depend on regional currency and conversion rates; brand/collection combinations need predictable seed inventory. | Seed deterministic hotels across brands/collections/rates in staging and assert exact filtered sets. |
| **End-to-end room checkout & member payment** | Requires member credentials, `PAY WITH D$`, PII, and payment gateway. | Execute in isolated staging sandbox with synthetic member test accounts injected via CI secrets/env vars. |

---

## Final Offline Validation

- Seven E2E scenarios are discoverable in `tests/e2e/hotel-search.spec.ts`.
- Eight unit tests cover date formatting/ranges, environment configuration, and localized price parsing.
- `GHA_NEG_002` passed as a local synthetic `HTTP 429` route-interception test.
