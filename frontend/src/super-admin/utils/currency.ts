/**
 * Centralized Indian Rupee (INR / ₹) formatting utilities for the
 * HRX Global Super Admin portal. Uses native Intl.NumberFormat('en-IN')
 * with zero external exchange-rate API dependencies.
 */

export const SA_CURRENCY_CODE = "INR" as const;
export const SA_CURRENCY_SYMBOL = "₹" as const;

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const inNumberFormatter = new Intl.NumberFormat("en-IN");

/**
 * Format an amount in Indian Rupees using Indian numbering conventions.
 * Examples:
 * - formatInr(1000)      -> "₹1,000.00"
 * - formatInr(25000)     -> "₹25,000.00"
 * - formatInr(125000)    -> "₹1,25,000.00"
 * - formatInr(1000000)   -> "₹10,00,000.00"
 */
export function formatInr(
  amount: number | string | null | undefined,
  options?: { minimumFractionDigits?: number; maximumFractionDigits?: number }
): string {
  const numeric = typeof amount === "string" ? Number(amount) : Number(amount ?? 0);
  const safe = Number.isFinite(numeric) ? numeric : 0;

  if (
    options &&
    (options.minimumFractionDigits !== undefined ||
      options.maximumFractionDigits !== undefined)
  ) {
    const max = options.maximumFractionDigits ?? 2;
    const min = Math.min(options.minimumFractionDigits ?? max, max);
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: min,
      maximumFractionDigits: max,
    }).format(safe);
  }

  return inrFormatter.format(safe);
}

/**
 * Format a numeric value using en-IN grouping without a currency symbol.
 */
export function formatNumberIn(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return inNumberFormatter.format(safe);
}

/**
 * Format an amount for a specific currency code, defaulting to INR ('en-IN').
 * Handles invalid currency codes safely by falling back to INR formatting.
 */
export function formatCurrency(
  amount: number | string | null | undefined,
  currency: string = SA_CURRENCY_CODE
): string {
  const numeric = typeof amount === "string" ? Number(amount) : Number(amount ?? 0);
  const safe = Number.isFinite(numeric) ? numeric : 0;
  const code = (currency || SA_CURRENCY_CODE).trim().toUpperCase();

  if (code === "INR") {
    return inrFormatter.format(safe);
  }

  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safe);
  } catch {
    return inrFormatter.format(safe);
  }
}
