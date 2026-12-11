import { expect, test } from '@playwright/test';
import {
  assertTestTargetAllowed,
  readBoolean,
  readInteger,
} from '../../config/environment';

function withEnvironmentValue(
  name: string,
  value: string | undefined,
  operation: () => void,
): void {
  const previousValue = process.env[name];
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }

  try {
    operation();
  } finally {
    if (previousValue === undefined) {
      delete process.env[name];
    } else {
      process.env[name] = previousValue;
    }
  }
}

test('validates integer environment values and defaults', () => {
  withEnvironmentValue('QA_TEST_INTEGER', '25', () => {
    expect(readInteger('QA_TEST_INTEGER', 10, 1)).toBe(25);
  });
  withEnvironmentValue('QA_TEST_INTEGER', undefined, () => {
    expect(readInteger('QA_TEST_INTEGER', 10, 1)).toBe(10);
  });
  withEnvironmentValue('QA_TEST_INTEGER', '-1', () => {
    expect(() => readInteger('QA_TEST_INTEGER', 10, 0)).toThrow(/must be an integer/);
  });
});

test('accepts only explicit boolean environment values', () => {
  withEnvironmentValue('QA_TEST_BOOLEAN', 'true', () => {
    expect(readBoolean('QA_TEST_BOOLEAN', false)).toBe(true);
  });
  withEnvironmentValue('QA_TEST_BOOLEAN', 'FALSE', () => {
    expect(readBoolean('QA_TEST_BOOLEAN', true)).toBe(false);
  });
  withEnvironmentValue('QA_TEST_BOOLEAN', 'yes', () => {
    expect(() => readBoolean('QA_TEST_BOOLEAN', false)).toThrow(/must be "true" or "false"/);
  });
});

test('allows an explicit non-production target', () => {
  expect(() => assertTestTargetAllowed('https://qa.example.com')).not.toThrow();
});
