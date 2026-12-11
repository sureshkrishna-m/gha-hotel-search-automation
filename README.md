# GHA DISCOVERY - Hotel Search Automation Framework

## 1. Project Overview
A production-safe, maintainable UI test automation framework built with **Playwright** and **TypeScript** using the **Page Object Model (POM)** to validate the Hotel Search user journey on `https://www.ghadiscovery.com`.

## 2. Assignment Scope
Covers the end-to-end Hotel Search journey on `ghadiscovery.com`:
1. Navigate to GHA DISCOVERY and handle conditional CookieYes consent.
2. Search for hotels by destination using autocomplete suggestions.
3. Select dynamic future check-in and check-out dates.
4. Configure guests/rooms and submit the search.
5. Verify search results URL query parameters, total results count, and rendered hotel card attributes.
6. Apply an available filter (`Show available hotels only`) and verify every displayed hotel card complies with the filter business rule.
7. Apply the `Signature Luxury` hotel collection filter and verify that displayed cards match it.
8. Sort Dubai results by `Price: Low - High` and verify ascending member-price ordering.
9. Validate negative behavior for empty-destination inline validation and unknown-destination zero-result outcomes.
10. Verify production safety through the local HTTP 429 route-interception guardrail test and passive 403/Cloudflare/CAPTCHA protections.

## 3. Technology Stack
- **Language:** TypeScript (`^5.7.0`, strict mode)
- **Browser Automation & Runner:** Playwright Test (`^1.50.0`)
- **Runtime:** Node.js (18+; verified locally with TypeScript `5.7` and Playwright `1.50`)
- **Environment Management:** `dotenv` (`^16.4.7`)
- **Design Pattern:** Page Object Model (`BasePage`, `HomePage`, `SearchResultsPage`) + Playwright Custom Fixtures
- **Reporting:** Playwright `list` + `html` reporters
- **Browser:** Chromium (Desktop viewport `1440x900`)

## 4. Framework Architecture
- **`config/environment.ts`**: Validated environment configuration (`BASE_URL`, browser mode, timeouts, production opt-in, monitored API hosts, and rate-limit guard mode) loaded via `dotenv`.
- **`pages/BasePage.ts`**: Shared navigation, guarded action execution, and conditional CookieYes banner dismissal.
- **`pages/HomePage.ts`**: Destination autocomplete, `react-nice-dates` calendar navigation/selection, guests/rooms nudgers, inline validation locator, and visible desktop search submission.
- **`pages/SearchResultsPage.ts`**: Async rate/availability settling, URL query parameter extraction, visible `.tid-card:visible` card parsing, `"Show available hotels only"` toggling (`setAvailableOnlyFilter`), collection filtering, sorting (`selectSortOption`), and pagination support.
- **`fixtures/test-fixtures.ts`**: Injects `rateLimitGuard`, `homePage`, and `searchResultsPage` with automatic post-test health assertion and listener cleanup.
- **`utils/dateHelper.ts`**: Dynamic future stay-date generation and `react-nice-dates` month-header math.
- **`utils/priceHelper.ts`**: Localized member-price parsing for sorting and card assertions.
- **`utils/rateLimitGuard.ts`**: Passive network & DOM listener detecting `HTTP 429`, `HTTP 403`, Cloudflare challenge headers/pages, and CAPTCHA widgets—aborting immediately without retrying or bypassing.
- **`test-data/hotel-search-data.ts`**: Strongly typed centralized test scenarios and validation constants.

## 5. Project Structure

```text
gha-hotel-search-automation/
├── .github/
│   └── workflows/
│       └── playwright.yml
├── config/
│   └── environment.ts
├── docs/
│   ├── assignment-compliance.md
│   ├── interview-presentation.md
│   ├── test-scenarios.md
│   └── test-strategy.md
├── fixtures/
│   └── test-fixtures.ts
├── pages/
│   ├── BasePage.ts
│   ├── HomePage.ts
│   └── SearchResultsPage.ts
├── test-data/
│   └── hotel-search-data.ts
├── tests/
│   ├── e2e/
│   │   └── hotel-search.spec.ts
│   └── unit/
│       ├── date-helper.spec.ts
│       ├── environment.spec.ts
│       └── price-helper.spec.ts
├── utils/
│   ├── dateHelper.ts
│   ├── priceHelper.ts
│   └── rateLimitGuard.ts
├── .gitignore
├── package.json
├── playwright.config.ts
├── tsconfig.json
└── README.md
```

## 6. Prerequisites
- Node.js 18+ and npm
- Chromium browser binary installed via Playwright

## 7. Installation Instructions
```bash
npm install
```

## 8. Browser Installation
```bash
npx playwright install chromium
```

## 9. Configuration and Test Data
- **Environment Configuration:** Defaults live in [config/environment.ts](config/environment.ts): `BASE_URL=https://www.ghadiscovery.com`, headless mode enabled, `SLOW_MO_MS=0`, navigation/action/expect/rate-hydration/test timeouts of `30_000`/`15_000`/`15_000`/`45_000`/`120_000` ms, and `STRICT_RATE_LIMIT_GUARD=true`. Settings can be overridden with environment variables or an untracked `.env` file. Production is allowed by default; set `ALLOW_PRODUCTION_TESTS=false` to block it. Use `RATE_LIMIT_MONITORED_HOSTS` to include additional API hosts.
- **Playwright Safety Settings ([playwright.config.ts](playwright.config.ts)):**
  - `fullyParallel: false`, `workers: 1`, `retries: 0`
  - `launchOptions.args`: `--deny-permission-prompts`, `--disable-notifications`, `--disable-features=FedCm`, `--no-first-run`, `--no-default-browser-check` (suppresses Chrome location/notification prompts, Google FedCM sign-in popups, and first-run dialogs)
  - `screenshot: 'on'`, `video: 'retain-on-failure'`, `trace: 'retain-on-failure'`
  - `reporter: [['list'], ['html', { open: 'never' }]]`
- **Test Data ([test-data/hotel-search-data.ts](test-data/hotel-search-data.ts)):** Uses relative day offsets (`checkInOffsetDays`, `stayNights`) resolved dynamically at runtime by [utils/dateHelper.ts](utils/dateHelper.ts), preventing expired-date failures.

## 10. Exact Commands to Execute Tests

Offline static & guardrail checks (zero live production traffic):
```bash
npm run typecheck
npx playwright test --list
npm run test:unit
BASE_URL=http://127.0.0.1:4173 HEADLESS=true npx playwright test tests/e2e/hotel-search.spec.ts --grep "GHA_NEG_002"
```

Live test execution commands (run sequentially, 1 worker; production is the default target):
```bash
# Run against the default production URL
npm test

# Override the target if a staging environment becomes available
BASE_URL=https://your-staging-host.example npm test

# Select positive or negative scenarios
npx playwright test tests/e2e/hotel-search.spec.ts --grep "GHA_POS_"
npx playwright test tests/e2e/hotel-search.spec.ts --grep "GHA_NEG_"

# Full suite against staging (headless by default)
BASE_URL=https://your-staging-host.example npm test

# Local headed debugging with slower actions
npm run test:e2e:headed

# Open HTML report after a run
npm run report
```

## 11. Covered Scenarios
Detailed specifications live in [docs/test-scenarios.md](docs/test-scenarios.md) and [docs/test-strategy.md](docs/test-strategy.md):
- **`GHA_POS_001` (Positive — Primary):** Search `"Dubai"` with dynamic future dates (`today + 35 days`, 3 nights, `2 Adults`, `0 Children`, `1 Room`), verify pre-submit UI inputs, verify `/search/hotels` URL parameters and pre-filter results, enable `"Show available hotels only"`, verify result count invariant (`totalCountAfter <= totalCountBefore`) and every visible hotel card (`name`, `location`, `isUnavailable === false`, `memberPriceValue > 0`, `hasBookNowCta === true`).
- **`GHA_POS_002` (Positive — Collection filter):** Search `"Dubai"` and apply `Signature Luxury`; verify a positive filtered result count and that all visible cards match the collection.
- **`GHA_POS_003` (Positive — Multi-Guest):** Search `"London"` (`today + 45 days`, 2 nights, `3 Adults`, `1 Child`, `1 Room`) and validate URL parameters and results.
- **`GHA_POS_004` (Positive — Sorting):** Search `"Dubai"`, select `Price: Low - High` (`#sortPriceA`) once async rates load, assert URL sort params (`sortBy=price`, `sortDirection=asc`), require `>= 2` priced cards, and validate non-decreasing member prices.
- **`GHA_NEG_001` (Negative — Empty destination):** Attempt search submission with an empty destination, verify client-side inline validation message (`"Please enter a city, country, brand or hotel to start searching."`) is displayed and navigation to `/search/hotels` is prevented.
- **`GHA_NEG_002` (Safety — Offline Synthetic):** Intercept a local route via `page.route()` returning `HTTP 429` and verify `rateLimitGuard` raises `RateLimitOrBotProtectionError` immediately.
- **`GHA_NEG_003` (Negative — Unknown destination):** Submit a synthetic unknown destination and verify a zero-result state with no rendered hotel cards.

## 12. Assertion and Validation Approach
- **Pre-Submit UI Verification:** Confirms selected destination and formatted `CHECK IN` / `CHECK OUT` display values before submission.
- **URL & Application State:** Validates `keyword`, `startDate`, `endDate`, `room1Adults`, `room1Children`, and sort query params alongside visible results headers (`h4` `"results found"`).
- **Filter Business-Rule Validation (`GHA_POS_001`):** Does **not** stop at checkbox state. Captures `totalCountBefore`, asserts `totalCountAfter <= totalCountBefore`, asserts zero `.tid-hotelUnavailable` badges, and validates every rendered `.tid-card:visible` item has a non-empty name, destination match, positive numeric member price, and active `BOOK NOW` CTA.
- **Non-Vacuous Sort Checks (`GHA_POS_004`):** Enforces `prices.length >= 2` before pairwise ordering comparison.
- **Observed Negative Validation (`GHA_NEG_001`):** Validates exact inline `<p>` message and non-navigation rather than invented error text.

## 13. Final Verification Evidence
The following checks were executed against the finalized implementation:

| Check | Status | Result |
|---|---|---|
| `npm run typecheck` | **Passed** | Strict TypeScript compilation completed with no errors. |
| `npm run test:unit` | **Passed** | 8 unit tests passed across date, environment, and price parsing helpers. |
| `npx playwright test --list` | **Passed** | Discovered 15 tests in 4 files: 7 E2E scenarios and 8 unit tests. |
| `GHA_NEG_002` synthetic HTTP 429 check | **Passed** | The local route-interception test passed in `376ms` and recorded `HTTP 429` guardrail abort behavior. |

The validation results above are an offline snapshot and do not include a live production run. GitHub Actions runs the E2E suite against production on pull requests targeting `main` and pushes to `main`.

## 14. Bugs and Observations
Directly observed on `https://www.ghadiscovery.com` during live Chrome DevTools inspection:
1. **Unknown Destination Autocomplete UX:** Typing `"AtlantisNonExistentCity999"` calls `GET https://cms.ghadiscovery.com/api/autocomplete?keyword=AtlantisNonExistentCity999`, which returns `noResults: { text: "No results found.", status: true }`. However, the UI dropdown does **not** display `"No results found."`—it continues showing `"RECENT SEARCHES"` and `"MOST POPULAR DESTINATIONS"`, and clicking Search navigates to `/search/hotels` with `totalCount: 0`.
2. **Duplicate Mobile/Desktop DOM Nodes:** Search buttons (`button.tid-SearchBtn`), filter/sort panels, and hotel cards render hidden mobile/alternate-view copies earlier in the DOM, requiring `:visible` scoping on desktop locators.
3. **Visually-Hidden Filter & Sort Inputs:** Filter checkboxes (`.checkbox_visuallyHidden__7mBZN`) and sort radios (`.radio_visuallyHidden__3Y0zB`) are `1x1px` clipped elements; direct input clicks time out, so automation clicks the visible `<label>`.
4. **Async Rate Hydration & Sort Gating:** Hotel cards render before room rates resolve; `#sortPriceA` and price checkboxes stay disabled (`"Sort by price is not available while prices are loading. Please wait."`) until rates finish loading.
5. **DOM Naming Quirks:** Site uses `.tid-avialableFilter` (typo for `available`) and `#sortBrandD` as the `id` for `"Price: High - Low"`.
6. **Calendar Accessibility & Header Format:** `react-nice-dates` omits the year in `.nice-dates-navigation_current` for the current year (`"December"` vs. `"January 2027"`), and prev/next month `<a>` links lack `href` and `aria-label` and are skipped by `Tab` navigation.
7. **No Star Ratings on Cards or Filters:** Neither the filter sidebar nor `.tid-card` exposes hotel star ratings; cards display Brand and Collection tier (`UPSCALE`, `GREEN COLLECTION`).

## 15. Production Restrictions
- Single worker (`workers: 1`), sequential execution (`fullyParallel: false`), `retries: 0`, `slowMo: 0` by default, and no load/loop testing.
- Production is the default target and can be disabled with `ALLOW_PRODUCTION_TESTS=false`; tests remain serial with zero retries and the rate-limit guard enabled. Configure `RATE_LIMIT_MONITORED_HOSTS` for any cross-origin application APIs.
- `utils/rateLimitGuard.ts` immediately aborts on `HTTP 429`, `HTTP 403`, Cloudflare challenge headers/interstitials, or CAPTCHA selectors without retrying or bypassing.
- GitHub Actions CI ([.github/workflows/playwright.yml](.github/workflows/playwright.yml)) runs type, discovery, unit, and synthetic guardrail checks, then runs the full E2E suite against production on pull requests targeting `main` and pushes to `main`. For pushes to `main`, the latest generated report is published publicly to [GitHub Pages](https://sureshkrishna-m.github.io/gha-hotel-search-automation/); its URL also appears in the run summary. Pull-request runs retain a private Actions report artifact.
- GitHub Pages is configured to deploy from GitHub Actions. If you recreate this workflow in another repository, enable it under **Settings → Pages** and select **GitHub Actions** as the build and deployment source.

## 16. Coverage Notes
- The suite contains seven E2E tests and eight focused unit tests. Unit tests cover date ranges, environment parsing/target safety, and localized price parsing.
- The guest configurator currently supports a single room; multi-room inputs fail explicitly rather than silently updating only the first room.
- Staging-only checks (full pagination, filter uncheck automation, inverted date-range disabled state automation, multi-currency price-bucket validation, multi-filter combinations, and authenticated member checkout) are documented in [docs/test-scenarios.md](docs/test-scenarios.md).

## 17. Secure Credential Handling
- No credentials, API tokens, loyalty member numbers, payment details, or personal customer data exist anywhere in code, logs, screenshots, or reports.
- Local non-production overrides use an untracked `.env` file (`.gitignore` excludes `.env`, `node_modules/`, `test-results/`, `playwright-report/`). In CI, staging credentials would be supplied via encrypted repository secrets mapped to environment variables.

## 18. AI Tools Used and Verification
- **AI Tools Used:** AI coding assistant and browser inspection subagent (Chrome DevTools MCP) for live DOM exploration, test strategy synthesis, framework refinements, and documentation.
- **Verification Process:**
  - Confirmed all selectors, error messages, filter counts (`39 -> 36`), and card attributes directly against live `https://www.ghadiscovery.com` via Chrome DevTools.
  - Corrected an earlier AI-authored assumption in `GHA_NEG_001` (unknown destination autocomplete) after live inspection revealed the dropdown still shows Popular Destinations and navigates to `0 results found`, replacing it with the deterministic empty-destination validation test.
  - Revalidated the finalized offline baseline with strict TypeScript compilation, Playwright test discovery, unit tests, and the synthetic HTTP 429 guardrail test.

## 19. Future Improvements
- Target automated CI runs at a dedicated **QA/staging** environment with WAF rate limits allowlisted for CI runners and seeded deterministic hotel inventory.
- Add network/GraphQL response assertions alongside UI checks to cross-verify card counts, rates, and filter payloads against backend API data.
- Expand staging coverage to test filter reset/clearing, multi-filter combinations (Brand + Collection + Availability), currency-normalized price filters, and authenticated member booking flows.
