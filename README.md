# GHA DISCOVERY — Hotel Search Automation Framework

## 1. Project Objective
A production-safe, maintainable UI test automation framework built with **Playwright** and **TypeScript** using the **Page Object Model (POM)** to validate the Hotel Search user journey on `https://www.ghadiscovery.com`.

## 2. Assignment Scope
Covers the end-to-end Hotel Search journey:
1. Navigate to GHA DISCOVERY and handle conditional cookie consent.
2. Search for hotels by destination using autocomplete suggestions.
3. Select dynamic future check-in and check-out dates.
4. Configure guests/rooms and execute the search.
5. Verify search results URL parameters, results count, and rendered hotel card details.
6. Apply an available filter (`Show available hotels only`) and verify every displayed hotel card complies with the filter business rule.
7. Validate negative behavior (unknown destination autocomplete rejection) and production rate-limit guardrails.

## 3. Technology Stack
- **Language:** TypeScript (`^5.7.0`, strict mode)
- **Browser Automation & Runner:** Playwright Test (`^1.50.0`)
- **Runtime:** Node.js (`v26.11.1` verified locally)
- **Environment Management:** `dotenv` (`^16.4.7`)
- **Design Pattern:** Page Object Model (`BasePage`, `HomePage`, `SearchResultsPage`) + Playwright Fixtures
- **Reporting:** Playwright `list` + `html` reporters
- **Browser:** Chromium (Desktop viewport `1440x900`)

## 4. Framework Architecture
- **`config/environment.ts`**: Centralized environment configuration (`BASE_URL`, timeouts, `slowMo`, `headless`, strict guard toggle) loaded via `dotenv`.
- **`pages/BasePage.ts`**: Shared navigation, guarded action execution, and conditional CookieYes banner dismissal.
- **`pages/HomePage.ts`**: Destination autocomplete, `react-nice-dates` calendar navigation/selection, guests/rooms nudgers, and visible desktop search submission.
- **`pages/SearchResultsPage.ts`**: Async rate/availability settling, URL query parameter extraction, hotel card parsing (`.tid-card`), filter toggling (`setAvailableOnlyFilter`), sorting (`selectSortOption`), and view/pagination helpers.
- **`fixtures/test-fixtures.ts`**: Injects `rateLimitGuard`, `homePage`, and `searchResultsPage` with automatic post-test health assertion and listener cleanup.
- **`utils/dateHelper.ts`**: Dynamic future stay-date generation and `react-nice-dates` month-header math.
- **`utils/rateLimitGuard.ts`**: Passive network & DOM listener detecting HTTP `429`, HTTP `403`, Cloudflare challenge headers/pages, and CAPTCHA widgets—aborting immediately without retrying or bypassing.
- **`test-data/hotel-search-data.ts`**: Strongly typed centralized test scenarios.

## 5. Project Structure

```text
gha-hotel-search-automation/
├── .github/
│   └── workflows/
│       └── playwright.yml
├── config/
│   └── environment.ts
├── docs/
│   └── test-scenarios.md
├── fixtures/
│   └── test-fixtures.ts
├── pages/
│   ├── BasePage.ts
│   ├── HomePage.ts
│   └── SearchResultsPage.ts
├── test-data/
│   └── hotel-search-data.ts
├── tests/
│   ├── hotel-search.spec.ts
│   └── hotel-search-negative.spec.ts
├── utils/
│   ├── dateHelper.ts
│   └── rateLimitGuard.ts
├── .gitignore
├── package.json
├── playwright.config.ts
├── tsconfig.json
└── README.md
```

## 6. Prerequisites
- Node.js 18+ (tested on Node `v26.11.1`, npm `11.20.0`)
- Chromium browser binary via Playwright

## 7. Installation Commands
```bash
npm install
```

## 8. Browser Setup
```bash
npx playwright install chromium
```

## 9. Configuration
Defaults are defined in [config/environment.ts](config/environment.ts) (`BASE_URL=https://www.ghadiscovery.com`, timeouts, `slowMo: 500`, `headless: false`). You can override them via shell environment variables (e.g., `BASE_URL=https://staging.example.com npm test`) or an optional local `.env` file (ignored by Git).
Key settings in [playwright.config.ts](playwright.config.ts):
- `fullyParallel: false`, `workers: 1`, `retries: 0`
- `headless: false`, `launchOptions: { slowMo: 500 }`
- `screenshot: 'only-on-failure'`, `video: 'retain-on-failure'`, `trace: 'retain-on-failure'`
- `timeout: 90_000`, `expect.timeout: 15_000`, `navigationTimeout: 30_000`, `actionTimeout: 15_000`

## 10. Test Data
Centralized in [test-data/hotel-search-data.ts](test-data/hotel-search-data.ts) using relative day offsets (`checkInOffsetDays`, `stayNights`) resolved at runtime by [utils/dateHelper.ts](utils/dateHelper.ts) so tests never fail due to hardcoded past dates.

## 11. Running Positive Tests
```bash
npx playwright test tests/hotel-search.spec.ts
```

## 12. Running Negative & Safety Tests
```bash
npx playwright test tests/hotel-search-negative.spec.ts
```

## 13. Running the Complete Suite
```bash
npm test
```
TypeScript static verification (offline, zero live traffic):
```bash
npm run typecheck
```

## 14. Viewing Reports
```bash
npm run report
```

## 15. Assertions and Validation Strategy
- **Search Inputs & Navigation:** Verifies autocomplete selection updates input value, URL transitions to `/search/hotels`, and query parameters (`keyword`, `startDate`, `endDate`, `room1Adults`, `room1Children`) match test data.
- **Results Integrity:** Waits for async rates/availability on `.tid-card` before reading cards; verifies total results count `> 0`, hotel names, and destination location text.
- **Filter Business-Rule Compliance (`GHA_TC_001`):** After checking `Show available hotels only`, iterates over **every** displayed `.tid-card` to verify `isUnavailable === false`, positive numeric member rate (`memberPriceValue > 0`), and presence of the `BOOK NOW` CTA.
- **Sort Verification (`GHA_TC_003`):** Confirms `sortBy=price` and `sortDirection=asc` in URL and verifies non-decreasing numeric member prices across available cards.
- **Negative & Guardrail Assertions:** Confirms unknown destination produces `0` `.tid-acItem` matches with no search navigation, and synthetic `HTTP 429` raises `RateLimitOrBotProtectionError`.

## 16. Bugs and Observations
Observed directly on `https://www.ghadiscovery.com` during inspection and execution:
1. **Duplicate Mobile/Desktop DOM Controls:** Both the search button (`button.tid-SearchBtn`) and sidebar filter/sort controls (`#sortPriceA`, `.tid-avialableFilter`) render a hidden mobile copy first in the DOM. Desktop locators must filter with `:visible`.
2. **Async Rate Hydration Delay:** Hotel cards render before room rates load via XHR; sort radio buttons (`#sortPriceA`) remain `disabled` and `.CardPricesWapper h5` is absent until the rates API resolves.
3. **DOM Naming Quirks:** The site uses `.tid-avialableFilter` (typo for `available`) and `#sortBrandD` as the `id` for `"Price: High - Low"`.
4. **Calendar Month Header Format:** `react-nice-dates` omits the year in `.nice-dates-navigation_current` for months in the current year (e.g., `"December"` vs `"January 2027"`), handled by `parseCalendarHeader`.
5. **No Star Rating on Result Cards:** `.tid-card` does not expose hotel star ratings; `Show available hotels only` is therefore used for verifiable per-card filter compliance.

## 17. Production Restrictions
- **Live CloudFront Rate Limiting:** Consecutive test runs against `www.ghadiscovery.com` triggered `HTTP 403` (`server=CloudFront`) responses during the third live run. `utils/rateLimitGuard.ts` detected the `403` immediately and aborted without retrying.
- No parallel workers, no retries (`retries: 0`), no load testing, and no automated CI triggers against production.

## 18. Execution Status & Incomplete Checks
| Item | Status | Notes |
|---|---|---|
| TypeScript check (`npm run typecheck`) | **Executed & Passed** | Exit code `0` after final edit. |
| Test discovery (`npx playwright test --list`) | **Executed & Passed** | All 5 tests discovered across 2 spec files. |
| `GHA_TC_001` (Dubai search + `Show available hotels only` compliance) | **Executed & Passed** (`13.2s`) / **Blocked on cooldown** | Passed end-to-end after switching `submitSearch` to `toHaveURL`; latest consecutive run triggered CloudFront `HTTP 403` cooldown. |
| `GHA_TC_001B` (London multi-guest search) | **Executed & Passed** (`11.8s`–`12.2s`) / **Blocked on cooldown** | Passed in two live runs; latest consecutive run triggered CloudFront `HTTP 403` cooldown. |
| `GHA_TC_003` (Price: Low - High sort) | **Executed & Passed** (`14.9s`) / **Blocked on cooldown** | Passed live; also revealed a GTM telemetry `403` beacon (now excluded in `rateLimitGuard.ts`) before hitting CloudFront `403` cooldown. |
| `GHA_TC_002` (Unknown destination negative) | **Executed & Passed** (`4.0s`–`4.3s`) / **Blocked on cooldown** | Passed live; latest consecutive run triggered CloudFront `HTTP 403` cooldown. |
| `GHA_TC_004` (Synthetic HTTP 429 guardrail) | **Executed & Passed** (`894ms`) | Verified locally via Playwright `page.route()` in latest run. |
| Empty-destination submit & checkout/PII | **Not Verified** | Deferred to staging/approval; see [docs/test-scenarios.md](docs/test-scenarios.md). |

## 19. Credentials and Secret Management
- Zero credentials, API tokens, or customer PII are stored anywhere in the repository.
- Any local `.env` file used for non-production overrides is excluded via `.gitignore`.

## 20. AI Tools Used & Verification
- An AI coding assistant and browser inspection subagent were used to inspect live DOM selectors on `https://www.ghadiscovery.com`, author the POM framework, and analyze failure traces (`trace.zip`, `error-context.md`).
- Every locator and behavior was verified against real DOM snapshots from live browser inspection and Playwright trace archives; static TypeScript compilation (`tsc --noEmit`) and Playwright test discovery were re-verified after the final edit.

## 21. CI/CD & Future Improvements
- **GitHub Actions (`.github/workflows/playwright.yml`):**
  - `push` / `pull_request` on `main` runs **offline static checks only** (`npm ci`, `npm run typecheck`, `npx playwright test --list`) so production is never hit automatically.
  - `workflow_dispatch` provides a manual trigger (`target_url`, `test_suite`, `headless`) that installs Chromium, runs serial tests (`workers: 1`), and uploads `playwright-html-report` and `playwright-failure-evidence` artifacts.
- **Future Improvements:**
  - Point scheduled CI runs at a dedicated **QA/staging** environment with WAF rate limits relaxed for test IPs.
  - Add API-level setup/assertions to cross-check UI card counts and rates against backend search responses.
