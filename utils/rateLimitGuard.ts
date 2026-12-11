import { Page, Response, TestInfo } from '@playwright/test';
import { environment } from '../config/environment';

export interface RateLimitViolation {
  reason: string;
  status?: number;
  url: string;
  timestamp: string;
  details?: string;
}

export class RateLimitOrBotProtectionError extends Error {
  public readonly violation: RateLimitViolation;

  constructor(violation: RateLimitViolation) {
    const statusLabel = violation.status !== undefined ? `HTTP ${violation.status}` : 'DOM/Challenge';
    super(
      `[RATE_LIMIT_GUARD] Aborted test due to ${violation.reason} (${statusLabel}) at ${violation.url} [${violation.timestamp}]` +
        (violation.details ? ` — ${violation.details}` : ''),
    );
    this.name = 'RateLimitOrBotProtectionError';
    this.violation = violation;
  }
}

export interface RateLimitGuardHandle {
  /** Returns the first detected violation, or null if none has occurred. */
  getViolation: () => RateLimitViolation | null;
  /** Throws RateLimitOrBotProtectionError immediately if a violation has been recorded. */
  assertHealthy: () => void;
  /** Actively inspects the current page URL and DOM for Cloudflare or CAPTCHA challenges. */
  checkPageForChallenge: () => Promise<void>;
  /** Races an async operation against the rate-limit abort signal for immediate termination. */
  guardAction: <T>(operation: Promise<T>) => Promise<T>;
  /** Clears recorded violation state (intended only for synthetic guardrail unit/route tests). */
  reset: () => void;
  /** Detaches network listeners cleanly during test teardown. */
  dispose: () => void;
}

const BOT_CHALLENGE_TEXT_PATTERNS = [
  /attention required!\s*\|\s*cloudflare/i,
  /just a moment\.\.\./i,
  /checking your browser before accessing/i,
  /verify you are human/i,
  /challenges\.cloudflare\.com/i,
  /cdn-cgi\/challenge-platform/i,
  /g-recaptcha/i,
  /hcaptcha/i,
  /cf-turnstile/i,
];

const BOT_CHALLENGE_SELECTORS = [
  'iframe[src*="challenges.cloudflare.com"]',
  'iframe[src*="recaptcha"]',
  'iframe[src*="hcaptcha.com"]',
  '#cf-challenge-running',
  '.cf-turnstile',
  'form#challenge-form',
];

const ANALYTICS_TELEMETRY_PATTERNS = [
  /\/measurement\/conversion/i,
  /\/g\/collect/i,
  /googleadservices\.com/i,
  /googletagmanager\.com/i,
  /google-analytics\.com/i,
  /doubleclick\.net/i,
];

function isAnalyticsTelemetryUrl(url: string): boolean {
  return ANALYTICS_TELEMETRY_PATTERNS.some((pattern) => pattern.test(url));
}

function isRelevantRequest(response: Response, monitoredHosts: string[]): boolean {
  const url = response.url();
  const resourceType = response.request().resourceType();

  if (response.request().isNavigationRequest() || resourceType === 'document') {
    return true;
  }

  if (isAnalyticsTelemetryUrl(url)) {
    return false;
  }

  const hostname = new URL(url).hostname.toLowerCase();
  const isMonitoredHost = monitoredHosts.some(
    (host) => hostname === host || hostname.endsWith(`.${host}`),
  );
  const isLocalTestHost = hostname === 'localhost' || hostname === '127.0.0.1';
  return (
    (isMonitoredHost || isLocalTestHost) &&
    (resourceType === 'xhr' || resourceType === 'fetch' || resourceType === 'document')
  );
}

function hasCloudflareChallengeHeaders(headers: Record<string, string>): boolean {
  const cfMitigated = headers['cf-mitigated']?.toLowerCase() ?? '';
  if (cfMitigated.includes('challenge')) {
    return true;
  }
  return Boolean(headers['cf-chl-bypass']);
}

/**
 * Attaches a passive response listener to detect HTTP 429, HTTP 403, Cloudflare challenges,
 * or CAPTCHA walls. Never retries or attempts to bypass security controls.
 */
export function attachRateLimitGuard(
  page: Page,
  testInfo?: TestInfo,
): RateLimitGuardHandle {
  const strictMode = environment.strictRateLimitGuard;
  let firstViolation: RateLimitViolation | null = null;
  let rejectAbort: ((err: RateLimitOrBotProtectionError) => void) | null = null;

  const createAbortSignal = (): Promise<never> => {
    const promise = new Promise<never>((_resolve, reject) => {
      rejectAbort = reject;
    });
    promise.catch(() => undefined);
    return promise;
  };
  let abortPromise = createAbortSignal();

  const resetAbortSignal = (): void => {
    abortPromise = createAbortSignal();
  };

  const recordViolation = (violation: RateLimitViolation): void => {
    if (firstViolation) {
      return;
    }
    firstViolation = violation;
    const error = new RateLimitOrBotProtectionError(violation);
    console.error(`\n${error.message}\n`);

    if (testInfo) {
      testInfo.annotations.push({
        type: 'rate-limit-or-bot-protection',
        description: error.message,
      });
    }

    if (strictMode && rejectAbort) {
      rejectAbort(error);
    }
  };

  const onResponse = async (response: Response): Promise<void> => {
    if (firstViolation) {
      return;
    }

    const status = response.status();
    const url = response.url();
    const headers = response.headers();
    const timestamp = new Date().toISOString();

    if (hasCloudflareChallengeHeaders(headers)) {
      recordViolation({
        reason: 'Cloudflare challenge header detected',
        status,
        url,
        timestamp,
        details: `cf-mitigated=${headers['cf-mitigated'] ?? 'unknown'}`,
      });
      return;
    }

    if (!isRelevantRequest(response, environment.rateLimitMonitoredHosts)) {
      return;
    }

    if (status === 429) {
      recordViolation({
        reason: 'HTTP 429 Too Many Requests',
        status,
        url,
        timestamp,
        details: headers['retry-after'] ? `Retry-After=${headers['retry-after']}` : undefined,
      });
      return;
    }

    if (status === 403) {
      recordViolation({
        reason: 'HTTP 403 Forbidden / Access Blocked',
        status,
        url,
        timestamp,
        details: headers['server'] ? `server=${headers['server']}` : undefined,
      });
      return;
    }

    // Inspect Cloudflare 503 interstitials or challenge HTML on document responses
    const isDocument = response.request().resourceType() === 'document';
    if (isDocument && (status === 503 || url.includes('cdn-cgi/challenge-platform'))) {
      try {
        const body = await response.text();
        const matchedPattern = BOT_CHALLENGE_TEXT_PATTERNS.find((pattern) => pattern.test(body));
        if (matchedPattern || url.includes('cdn-cgi/challenge-platform')) {
          recordViolation({
            reason: 'Cloudflare / Bot Challenge page detected',
            status,
            url,
            timestamp,
            details: matchedPattern ? `Matched pattern: ${matchedPattern.source}` : undefined,
          });
        }
      } catch {
        // Response body may already be unavailable if page navigated or closed
      }
    }
  };

  page.on('response', onResponse);

  const assertHealthy = (): void => {
    if (firstViolation && strictMode) {
      throw new RateLimitOrBotProtectionError(firstViolation);
    }
  };

  const checkPageForChallenge = async (): Promise<void> => {
    if (firstViolation) {
      if (strictMode) {
        assertHealthy();
      }
      return;
    }

    const currentUrl = page.url();
    if (currentUrl.includes('cdn-cgi/challenge-platform')) {
      recordViolation({
        reason: 'Cloudflare challenge URL detected',
        url: currentUrl,
        timestamp: new Date().toISOString(),
      });
      if (strictMode) {
        assertHealthy();
      }
      return;
    }

    for (const selector of BOT_CHALLENGE_SELECTORS) {
      const locator = page.locator(selector).first();
      if ((await locator.count()) > 0 && (await locator.isVisible())) {
        recordViolation({
          reason: 'CAPTCHA / Bot Challenge widget visible on page',
          url: currentUrl,
          timestamp: new Date().toISOString(),
          details: `Matched selector: ${selector}`,
        });
        break;
      }
    }

    if (!firstViolation) {
      const title = await page.title();
      const titlePattern = BOT_CHALLENGE_TEXT_PATTERNS.find((pattern) => pattern.test(title));
      if (titlePattern) {
        recordViolation({
          reason: 'Bot protection interstitial page title detected',
          url: currentUrl,
          timestamp: new Date().toISOString(),
          details: `Title="${title}"`,
        });
      }
    }

    if (strictMode) {
      assertHealthy();
    }
  };

  return {
    getViolation: () => firstViolation,
    assertHealthy,
    checkPageForChallenge,
    guardAction: async <T>(operation: Promise<T>): Promise<T> => {
      if (firstViolation && strictMode) {
        throw new RateLimitOrBotProtectionError(firstViolation);
      }
      return Promise.race([operation, abortPromise]);
    },
    reset: () => {
      firstViolation = null;
      resetAbortSignal();
    },
    dispose: () => {
      page.off('response', onResponse);
    },
  };
}
