import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

export interface EnvironmentConfig {
  baseUrl: string;
  headless: boolean;
  slowMoMs: number;
  navigationTimeoutMs: number;
  actionTimeoutMs: number;
  expectTimeoutMs: number;
  testTimeoutMs: number;
  strictRateLimitGuard: boolean;
}

export const environment: EnvironmentConfig = {
  baseUrl: process.env.BASE_URL || 'https://www.ghadiscovery.com',
  headless: (process.env.HEADLESS ?? 'false').toLowerCase() === 'true',
  slowMoMs: 500,
  navigationTimeoutMs: Number(process.env.NAVIGATION_TIMEOUT_MS) || 30_000,
  actionTimeoutMs: Number(process.env.ACTION_TIMEOUT_MS) || 15_000,
  expectTimeoutMs: 15_000,
  testTimeoutMs: 90_000,
  strictRateLimitGuard:
    (process.env.STRICT_RATE_LIMIT_GUARD ?? 'true').toLowerCase() !== 'false',
};
