export interface StayDateRange {
  checkIn: Date;
  checkOut: Date;
  checkInIso: string;
  checkOutIso: string;
  checkInDisplay: string;
  checkOutDisplay: string;
}

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const FULL_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/**
 * Returns a new Date shifted forward by the given number of days from today (midnight local).
 */
export function getFutureDate(daysFromToday: number, baseDate: Date = new Date()): Date {
  if (!Number.isInteger(daysFromToday) || daysFromToday < 0) {
    throw new Error(`daysFromToday must be a non-negative integer, received: ${daysFromToday}`);
  }
  const result = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  result.setDate(result.getDate() + daysFromToday);
  return result;
}

/**
 * Formats a Date as YYYY-MM-DD (matching URL query parameters like startDate/endDate).
 */
export function formatIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formats a Date as "DD MMM YYYY" (matching react-nice-dates input value, e.g., "15 Jan 2027").
 */
export function formatDisplayDate(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = SHORT_MONTHS[date.getMonth()];
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

/**
 * Builds a complete check-in/check-out date range relative to today.
 */
export function getStayDateRange(
  checkInOffsetDays: number,
  stayNights: number,
  baseDate: Date = new Date(),
): StayDateRange {
  if (!Number.isInteger(stayNights) || stayNights < 1) {
    throw new Error(`stayNights must be an integer >= 1, received: ${stayNights}`);
  }
  const checkIn = getFutureDate(checkInOffsetDays, baseDate);
  const checkOut = getFutureDate(checkInOffsetDays + stayNights, baseDate);

  return {
    checkIn,
    checkOut,
    checkInIso: formatIsoDate(checkIn),
    checkOutIso: formatIsoDate(checkOut),
    checkInDisplay: formatDisplayDate(checkIn),
    checkOutDisplay: formatDisplayDate(checkOut),
  };
}

/**
 * Parses the react-nice-dates month header (e.g., "December" or "January 2027").
 * When the year is omitted by react-nice-dates, it represents the current calendar year.
 */
export function parseCalendarHeader(
  headerText: string,
  referenceDate: Date = new Date(),
): { monthIndex: number; year: number } {
  const cleaned = headerText.trim().replace(/\s+/g, ' ');
  const parts = cleaned.split(' ');
  const monthName = parts[0];
  const monthIndex = FULL_MONTHS.findIndex(
    (m) => m.toLowerCase() === monthName.toLowerCase(),
  );

  if (monthIndex === -1) {
    throw new Error(`Unable to parse calendar month header: "${headerText}"`);
  }

  const parsedYear = parts[1] ? Number(parts[1]) : referenceDate.getFullYear();
  if (!Number.isInteger(parsedYear)) {
    throw new Error(`Unable to parse year from calendar header: "${headerText}"`);
  }

  return { monthIndex, year: parsedYear };
}

/**
 * Returns the signed number of months between a displayed calendar month and a target Date.
 */
export function getMonthDifference(
  displayed: { monthIndex: number; year: number },
  targetDate: Date,
): number {
  return (
    (targetDate.getFullYear() - displayed.year) * 12 +
    (targetDate.getMonth() - displayed.monthIndex)
  );
}
