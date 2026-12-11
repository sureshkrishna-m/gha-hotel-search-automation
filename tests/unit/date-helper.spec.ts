import { expect, test } from '@playwright/test';
import {
  formatDisplayDate,
  formatIsoDate,
  getFutureDate,
  getStayDateRange,
} from '../../utils/dateHelper';

test('builds a stay across a leap-day and month boundary', () => {
  const stay = getStayDateRange(1, 2, new Date(2024, 1, 28, 12));

  expect(stay.checkInIso).toBe('2024-02-29');
  expect(stay.checkOutIso).toBe('2024-03-02');
  expect(stay.checkInDisplay).toBe('29 Feb 2024');
  expect(stay.checkOutDisplay).toBe('02 Mar 2024');
});

test('rejects invalid date offsets and stay lengths', () => {
  expect(() => getFutureDate(-1)).toThrow(/non-negative integer/);
  expect(() => getStayDateRange(1, 0)).toThrow(/stayNights must be an integer >= 1/);
});

test('formats dates consistently for URL and UI values', () => {
  const date = new Date(2027, 0, 5);

  expect(formatIsoDate(date)).toBe('2027-01-05');
  expect(formatDisplayDate(date)).toBe('05 Jan 2027');
});
