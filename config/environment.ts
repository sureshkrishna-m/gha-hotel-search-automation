import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

export function readInteger(
  name: string,
  defaultValue: number,
  minimum: number,
): number {
  const rawValue = process.env[name];
  if (rawValue === undefined || rawValue.trim() === '') {
    return defaultValue;
  }

  const value = Number(rawValue);
  if (!Number.isSafeInteger(value) || value < minimum) {
    throw new Error(`${name} must be an integer >= ${minimum}, received "${rawValue}"`);
  }
  return value;
}

export function readBoolean(name: string, defaultValue: boolean): boolean {
  const rawValue = process.env[name];
  if (rawValue === undefined || rawValue.trim() === '') {
    return defaultValue;
  }

  const normalized = rawValue.trim().toLowerCase();
  if (normalized !== 'true' && normalized !== 'false') {
    throw new Error(`${name} must be "true" or "false", received "${rawValue}"`);
  }
  return normalized === 'true';
}

const configuredBaseUrl = process.env.BASE_URL;
const baseUrl =
  configuredBaseUrl === undefined ? 'https://www.ghadiscovery.com' : configuredBaseUrl.trim();
if (!baseUrl) {
  throw new Error('BASE_URL must not be empty');
}
let baseHostname: string;
try {
  const parsedBaseUrl = new URL(baseUrl);
  if (parsedBaseUrl.protocol !== 'http:' && parsedBaseUrl.protocol !== 'https:') {
    throw new Error('BASE_URL must use http or https');
  }
  baseHostname = parsedBaseUrl.hostname.toLowerCase().replace(/\.$/, '');
} catch (error) {
  throw new Error(`BASE_URL must be a valid http(s) URL: "${baseUrl}"`, { cause: error });
}

const extraRateLimitHosts = (process.env.RATE_LIMIT_MONITORED_HOSTS ?? '')
  .split(',')
  .map((host) => host.trim().toLowerCase().replace(/\.$/, ''))
  .filter(Boolean);

for (const host of extraRateLimitHosts) {
  if (new URL(`https://${host}`).hostname !== host) {
    throw new Error(`Invalid hostname in RATE_LIMIT_MONITORED_HOSTS: "${host}"`);
  }
}

const productionDomain = 'ghadiscovery.com';
const nonProductionLabels = new Set(['dev', 'development', 'qa', 'test', 'stage', 'staging']);
const isProductionHostname = (hostname: string): boolean => {
  const isGhaDomain =
    hostname === productionDomain || hostname.endsWith(`.${productionDomain}`);
  const isNamedNonProductionHost = hostname
    .split('.')
    .some((label) => nonProductionLabels.has(label));
  return isGhaDomain && !isNamedNonProductionHost;
};
const defaultRateLimitHosts =
  baseHostname === productionDomain || baseHostname.endsWith(`.${productionDomain}`)
    ? [productionDomain]
    : [];

export interface EnvironmentConfig {
  baseUrl: string;
  headless: boolean;
  slowMoMs: number;
  navigationTimeoutMs: number;
  actionTimeoutMs: number;
  expectTimeoutMs: number;
  rateHydrationTimeoutMs: number;
  testTimeoutMs: number;
  allowProductionTests: boolean;
  rateLimitMonitoredHosts: string[];
  strictRateLimitGuard: boolean;
}

export const environment: EnvironmentConfig = {
  baseUrl,
  headless: readBoolean('HEADLESS', true),
  slowMoMs: readInteger('SLOW_MO_MS', 0, 0),
  navigationTimeoutMs: readInteger('NAVIGATION_TIMEOUT_MS', 30_000, 1),
  actionTimeoutMs: readInteger('ACTION_TIMEOUT_MS', 15_000, 1),
  expectTimeoutMs: readInteger('EXPECT_TIMEOUT_MS', 15_000, 1),
  rateHydrationTimeoutMs: readInteger('RATE_HYDRATION_TIMEOUT_MS', 45_000, 1),
  testTimeoutMs: readInteger('TEST_TIMEOUT_MS', 120_000, 1),
  allowProductionTests: readBoolean('ALLOW_PRODUCTION_TESTS', true),
  rateLimitMonitoredHosts: [
    ...new Set([baseHostname, ...defaultRateLimitHosts, ...extraRateLimitHosts]),
  ],
  strictRateLimitGuard: readBoolean('STRICT_RATE_LIMIT_GUARD', true),
};

export function assertTestTargetAllowed(target: string): void {
  const hostname = new URL(target).hostname.toLowerCase().replace(/\.$/, '');
  if (!environment.allowProductionTests && isProductionHostname(hostname)) {
    throw new Error(
      'Production E2E execution is disabled because ALLOW_PRODUCTION_TESTS=false. Set it to true to run against the production BASE_URL.',
    );
  }
}
