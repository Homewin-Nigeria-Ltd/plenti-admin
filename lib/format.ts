const DEFAULT_LOCALE = "en-NG";
const DEFAULT_CURRENCY = "NGN";

export type FormatCurrencyOptions = {
  locale?: string;
  currency?: string;
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
};

/**
 * Formats a number as currency. Reusable across the project (dashboard, orders, finance, products, etc.).
 * @param amount - Value to format
 * @param options - Optional overrides (defaults: en-NG, NGN, 0 fraction digits)
 */
const FRACTION_DIGITS_MIN = 0;
const FRACTION_DIGITS_MAX = 20;

export function compactNaira(amount: number): string {
  if (!Number.isFinite(amount)) return "₦0";
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) {
    const value = amount / 1_000_000;
    const digits = abs >= 10_000_000 ? 1 : 2;
    return `₦${value.toFixed(digits).replace(/\.0+$/, "").replace(/(\.\d)0$/, "$1")}M`;
  }
  return formatCurrency(amount);
}

export function formatCurrency(
  amount: number,
  options?: FormatCurrencyOptions
): string {
  const {
    locale = DEFAULT_LOCALE,
    currency = DEFAULT_CURRENCY,
    minimumFractionDigits = 0,
    maximumFractionDigits,
  } = options ?? {};

  const min = Math.max(
    FRACTION_DIGITS_MIN,
    Math.min(FRACTION_DIGITS_MAX, minimumFractionDigits)
  );
  const max =
    maximumFractionDigits !== undefined
      ? Math.max(
          FRACTION_DIGITS_MIN,
          Math.min(FRACTION_DIGITS_MAX, maximumFractionDigits)
        )
      : min;
  const resolvedMax = Math.max(min, max);

  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: min,
    maximumFractionDigits: resolvedMax,
  }).format(amount);
}
