# GHA DISCOVERY — Hotel Search Test Strategy

## 1. Purpose & Scope
This test strategy governs automated UI verification of the **Hotel Search** user journey on `https://www.ghadiscovery.com`. It is designed around senior quality engineering principles: validating actual business outcomes, respecting production rate limits and security boundaries, keeping test maintenance low, and documenting confirmed application behaviors separately from assumptions or staging-only checks.

### In Scope
- Homepage hotel search form navigation and conditional CookieYes consent handling.
- Destination autocomplete lookup and selection.
- Dynamic future check-in and check-out date selection via `react-nice-dates`.
- Guest and room count configuration.
- Search submission and `/search/hotels` URL/query-state verification.
- Results page verification (total results header, rendered hotel cards, async rate hydration).
- Filter application (`Show available hotels only`) and per-card business-rule compliance validation.
- Sorting (`Price: Low - High`) order validation on available member rates.
- Negative validation (empty-destination search submission) and automated rate-limit/bot-protection guardrail verification.

### Out of Scope for Production Execution
- Booking checkout, member login, loyalty redemption (`PAY WITH D$`), and payment flows (require PII, credentials, and transactional state).
- High-concurrency, parallel worker runs, retry loops, and stress/load testing against live production.
- Multi-currency price-bucket mathematical verification (requires controlled backend inventory and exchange-rate fixtures in staging).

---

## 2. Confirmed Live Application Behavior (Baseline)
Observed during a single-session, normal-pace Chrome DevTools inspection of `https://www.ghadiscovery.com`:

1. **Homepage & Navigation**
   - `https://ghadiscovery.com/` redirects to `https://www.ghadiscovery.com/`.
   - CookieYes script loads cleanly; consent banner is conditional by region/session.
   - Desktop and mobile controls both exist in the DOM (mobile filter/search copies appear earlier in the DOM hidden on desktop), requiring `:visible` scoping in desktop selectors.
2. **Destination & Autocomplete**
   - Input (`input.tid-inputSearch`, placeholder `"Where to go next?"`) triggers `GET https://cms.ghadiscovery.com/api/autocomplete?keyword=...` and groups `button.tid-acItem` items under `CITIES`, `NEIGHBOURHOODS`, `HOTELS`, and `VACATION HOMES`.
   - For an unknown query (`"AtlantisNonExistentCity999"`), the API returns `noResults.status = true`, yet the UI dropdown still shows `"RECENT SEARCHES"` and `"MOST POPULAR DESTINATIONS"` rather than a `"No results found."` message, and submitting navigates to `/search/hotels` with `totalCount: 0`.
3. **Date Picker (`react-nice-dates`)**
   - Defaults to current date + 2 nights. Past dates and check-out dates earlier than the chosen check-in date are rendered as `span.nice-dates-day.-disabled` (`pointer-events: none`), preventing invalid past or inverted range selection via calendar clicks.
   - Month headers omit the year for the current calendar year (e.g., `"December"` vs. `"January 2027"`).
   - Calendar previous/next month links (`a.nice-dates-navigation_previous`, `a.nice-dates-navigation_next`) lack `href` and `aria-label` and are skipped by keyboard `Tab` navigation.
4. **Empty Destination Validation**
   - `button.tid-SearchBtn` remains enabled when destination is empty.
   - Clicking Search with an empty destination blocks navigation (remains on `https://www.ghadiscovery.com/`) and renders an inline validation `<p>` message: `"Please enter a city, country, brand or hotel to start searching."`.
5. **Search Results & Available Filters**
   - Results render 9 initial cards (`HotelCard` / `.tid-card`) behind `SHOW MORE` (`button.tid-showMoreHotels`), with total count in `h4` (e.g., `"39 results found"`).
   - Room rates and availability load asynchronously; while loading, price sort (`#sortPriceA`) and price checkboxes are disabled.
   - Hotel cards show Brand, Collection/Tier label (e.g., `UPSCALE`, `GREEN COLLECTION`), Property Name, Location, Member/Non-Member price or `"Unavailable for the selected dates"`, and `BOOK NOW` / `HOTEL DETAILS`. **Star ratings are not displayed on cards and no Star Rating filter exists.**
   - Filter and sort inputs (`input.checkbox_visuallyHidden__7mBZN`, `input.radio_visuallyHidden__3Y0zB`) are `1x1px` clipped elements; user interaction requires clicking the visible `<label>`.
   - Enabling `"Show available hotels only"` (`.tid-avialableFilter`) reduced Dubai sample results from `39` to `36`, removed `"Unavailable for the selected dates"` cards (`JA Ocean View Hotel`), replaced them with available properties, and ensured all displayed cards had numeric prices and active `BOOK NOW` links. Unchecking restored `39 results found` and the unavailable property.

---

## 3. Core Scenario Selection & Rationale

### Mandatory Positive Scenario (`GHA_POS_001`)
- **Objective:** Validate the end-to-end hotel search flow for `"Dubai"` with dynamic future dates (`today + 35 days`, `3 nights`, `2 Adults`, `0 Children`, `1 Room`) and `"Show available hotels only"` filter compliance.
- **Why `"Show available hotels only"` was selected as the primary filter:**
  - Every rendered hotel card exposes deterministic availability state (absence of `.tid-hotelUnavailable`, presence of numeric member rate `.CardPricesWapper h5`, and active `BOOK NOW` `<a>` CTA).
  - By contrast, star ratings do not exist on the site, and regional price-bucket filters depend on live currency conversion.
- **Business-Oriented Assertions:**
  - Verify selected UI inputs (destination value, formatted check-in/check-out values) before submission.
  - Verify URL parameters (`keyword`, `startDate`, `endDate`, `room1Adults`, `room1Children`) match search inputs.
  - Capture pre-filter `totalCountBefore` and `visibleCountBefore`; apply `"Show available hotels only"`; verify checkbox is checked, `totalCountAfter <= totalCountBefore`, and `totalCountAfter > 0`.
  - Iterate over **every** visible `.tid-card` to assert non-empty hotel name, matching destination location, `isUnavailable === false`, `memberPriceValue > 0`, and active `BOOK NOW` CTA.

### Mandatory Negative Scenario (`GHA_NEG_001`)
- **Objective:** Attempt to submit the search without entering/selecting a destination and validate actual application error handling.
- **Why this option was chosen (Preferred Option):**
  - Directly confirmed on the live application: clicking `button.tid-SearchBtn` with an empty destination prevents navigation and displays `"Please enter a city, country, brand or hotel to start searching."`.
  - Unlike unknown-destination typing (where the dropdown still renders Popular Destinations and submitting navigates to `0 results found`), empty-destination validation is deterministic and exercises client-side form validation directly.
- **Assertions:**
  - Verify destination input is empty and `button.tid-SearchBtn` is visible/enabled.
  - Click Search and assert the inline validation `<p>` with exact message `"Please enter a city, country, brand or hotel to start searching."` is visible.
  - Assert URL remains on the homepage and does not navigate to `/search/hotels`.

### Supporting Scenarios (Focused & High-Value)
- **`GHA_POS_002` (Collection filter):** Verifies `Signature Luxury` filtering returns matching visible cards.
- **`GHA_POS_003` (Multi-guest search — `"London"`):** Confirms non-default guest/children nudgers (`3 Adults`, `1 Child`, `1 Room`) propagate accurately to URL params and results.
- **`GHA_POS_004` (`Price: Low - High` sort):** Verifies async sort enablement, URL sort params (`sortBy=price`, `sortDirection=asc`), and strictly non-decreasing numeric member prices across `>= 2` available cards.
- **`GHA_NEG_002` (Synthetic HTTP 429 rate-limit guardrail):** Runs 100% locally via `page.route()` to prove `rateLimitGuard` aborts immediately on `HTTP 429` without retries or live traffic.
- **`GHA_NEG_003` (Unknown destination):** Submits a synthetic unknown keyword and verifies the URL state, zero result count, and absence of rendered hotel cards.

### Additional Considerations Evaluated (Not Automated Against Production)
| Consideration | Evaluation & Decision |
|---|---|
| **Check-out earlier than check-in** | Evaluated live: `react-nice-dates` marks earlier dates `.-disabled` (`pointer-events: none`), so invalid range cannot be clicked. Documented as UI guardrail observation; low ROI as a separate live prod test compared to empty-destination submit, though trivial to automate in staging. |
| **Unknown destination (`"AtlantisNonExistentCity999"`)** | Evaluated live: UI still shows Popular Destinations and submits to `0 results found` (`totalCount: 0`). Documented as a UX observation rather than asserting `0` dropdown items. |
| **Filter removal / reset** | Verified live via browser inspection (`36` -> `39 results found` when unchecked). Kept out of the automated production suite to minimize extra requests on a single run; recommended in staging. |
| **Multiple filter combinations (Brand + Collection + Available Only)** | High combinatorics and inventory sensitivity on live data; recommended in staging with seeded test hotels. |

---

## 4. Test Architecture & Reliability Principles
- **Pattern:** Page Object Model (`BasePage`, `HomePage`, `SearchResultsPage`) + Playwright custom fixtures (`fixtures/test-fixtures.ts`).
- **Synchronization:** Playwright web-first assertions (`toBeVisible`, `toBeEnabled`, `toHaveURL`, `toBeChecked`, `toHaveCount`); zero `waitForTimeout` calls.
- **Dynamic Test Data:** Relative offsets in `test-data/hotel-search-data.ts` resolved via `utils/dateHelper.ts` so tests never expire.
- **Efficient Inspection:** Concurrent card-summary reads limit per-card protocol overhead. Card assertions apply to rendered cards; full pagination coverage is reserved for staging.
- **Failure Evidence:** `screenshot: 'on'`, `video: 'retain-on-failure'`, `trace: 'retain-on-failure'`, plus Playwright HTML report.

---

## 5. Production Safety & Execution Policy
- **Serial Single-Worker Execution:** `workers: 1`, `fullyParallel: false`, `retries: 0`, `slowMo: 0`, `headless: true` by default. `SLOW_MO_MS` and `HEADLESS` can be overridden for local debugging.
- **Passive Rate-Limit & Challenge Guard (`utils/rateLimitGuard.ts`):** Monitors configured application hosts and DOM for `HTTP 429`, `HTTP 403`, Cloudflare headers/interstitials, and CAPTCHAs. Strict mode aborts without retries or bypasses.
- **Production Safety:** Production is the configured target for local runs and automated CI E2E on pull requests targeting `main` and pushes to `main`. `ALLOW_PRODUCTION_TESTS=false` disables production navigation locally; CI explicitly enables production and retains one worker, zero retries, and the strict rate-limit guard.
- **Zero Secrets/PII:** No credentials, tokens, payment details, or personal customer data exist in code, logs, or artifacts.

---

## 6. Final Offline Validation Status
- `npm run typecheck`: passed.
- `npm run test:unit`: 8 tests passed.
- `npx playwright test --list`: 15 tests discovered across 4 files (7 E2E and 8 unit).
- `GHA_NEG_002`: synthetic `HTTP 429` guardrail test passed with zero live-production traffic.

This offline validation snapshot does not include live GHA E2E execution evidence. GitHub Actions runs the live E2E suite against GHA DISCOVERY on pull requests targeting `main` and pushes to `main`.
