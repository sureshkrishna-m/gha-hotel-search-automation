export function parseDisplayedPrice(priceText: string): number | null {
  const numericText = priceText.replace(/[^\d.,]/g, '');
  if (!numericText || !/\d/.test(numericText)) {
    return null;
  }

  const lastDot = numericText.lastIndexOf('.');
  const lastComma = numericText.lastIndexOf(',');
  const decimalSeparatorIndex = Math.max(lastDot, lastComma);
  const decimalDigits =
    decimalSeparatorIndex >= 0 ? numericText.length - decimalSeparatorIndex - 1 : 0;
  const hasBothSeparators = lastDot >= 0 && lastComma >= 0;
  const hasDecimalSeparator =
    hasBothSeparators || (decimalSeparatorIndex >= 0 && decimalDigits > 0 && decimalDigits <= 2);

  const normalized = hasDecimalSeparator
    ? `${numericText.slice(0, decimalSeparatorIndex).replace(/[.,]/g, '')}.${numericText
        .slice(decimalSeparatorIndex + 1)
        .replace(/[.,]/g, '')}`
    : numericText.replace(/[.,]/g, '');
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}
