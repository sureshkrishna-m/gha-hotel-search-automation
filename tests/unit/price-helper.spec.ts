import { expect, test } from '@playwright/test';
import { parseDisplayedPrice } from '../../utils/priceHelper';

test('parses common currency and number formats', () => {
  expect(parseDisplayedPrice('USD 1,234.50')).toBe(1234.5);
  expect(parseDisplayedPrice('1.234,56 EUR')).toBe(1234.56);
  expect(parseDisplayedPrice('INR 1,23,456')).toBe(123456);
  expect(parseDisplayedPrice('AED 1,234')).toBe(1234);
});

test('returns null when the displayed text has no numeric price', () => {
  expect(parseDisplayedPrice('Unavailable for selected dates')).toBeNull();
});
