// Backend connection settings come from Vite env vars (see .env / .env.production)
// so switching hosts for deployment doesn't require touching source code.
export const schema = import.meta.env.VITE_API_SCHEMA;
export const host = import.meta.env.VITE_API_HOST;
export const projectFolder = import.meta.env.VITE_PROJECT_FOLDER;

// Realtime relay server (see sales-api/realtime-server) — reuses the same host as the API,
// just a different port. Unset (no VITE_REALTIME_PORT) means the feature stays off.
export const realtimePort = import.meta.env.VITE_REALTIME_PORT;
export const realtimeUrl = realtimePort ? `${schema}://${host}:${realtimePort}` : null;

export function blurForNoramlUsers() {
  // return classname has filter properties
  return "blurForNormalUsers";
}
export const url = `${schema}://${host}/${projectFolder}/public/api`;
export const webUrl = `${schema}://${host}/${projectFolder}/public`;
export const imagesUrl = `${schema}://${host}/${projectFolder}/public`;

export function formatNumber(
  number: number | string | null | undefined,
  decimals: number = 0,
): string {
  if (number === null || number === undefined) return "---";

  const numValue = Number(number);
  if (isNaN(numValue)) {
    console.warn("formatNumber received a non-numeric value:", number);
    return "---";
  }

  // Fix floating-point precision issues by rounding to specified decimals
  const roundedNumber =
    Math.round(numValue * Math.pow(10, decimals)) / Math.pow(10, decimals);

  // Convert to string and split by decimal point
  const parts = roundedNumber.toString().split(".");
  const integerPart = parts[0];
  const decimalPart = parts[1] || "";

  // Add commas to integer part
  const formattedInteger = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

  // Handle decimal part
  if (decimals === 0) {
    return formattedInteger;
  }

  // Pad decimal part with zeros if needed
  const paddedDecimal = decimalPart.padEnd(decimals, "0");

  return `${formattedInteger}.${paddedDecimal}`;
}

/**
 * Performs precise decimal arithmetic to avoid floating-point precision issues
 * @param a First number
 * @param b Second number
 * @param operation The operation to perform ('add', 'subtract', 'multiply', 'divide')
 * @param decimals Number of decimal places to round to (default: 2)
 * @returns Precise calculation result
 */
export function preciseCalculation(
  a: number,
  b: number,
  operation: "add" | "subtract" | "multiply" | "divide",
  decimals: number = 2,
): number {
  const factor = Math.pow(10, decimals);

  switch (operation) {
    case "add":
      return Math.round((a + b) * factor) / factor;
    case "subtract":
      return Math.round((a - b) * factor) / factor;
    case "multiply":
      return Math.round(a * b * factor) / factor;
    case "divide":
      if (b === 0) throw new Error("Division by zero");
      return Math.round((a / b) * factor) / factor;
    default:
      throw new Error("Invalid operation");
  }
}

/**
 * Calculates the sum of an array of numbers with precise decimal arithmetic
 * @param numbers Array of numbers to sum
 * @param decimals Number of decimal places to round to (default: 2)
 * @returns Precise sum
 */
export function preciseSum(numbers: number[], decimals: number = 2): number {
  return numbers.reduce(
    (sum, num) => preciseCalculation(sum, num, "add", decimals),
    0,
  );
}

/**
 * Formats a Date as YYYY-MM-DD using its LOCAL calendar fields (year/month/day) —
 * unlike `date.toISOString().split("T")[0]`, which converts to UTC first and so
 * rolls a local midnight back to the previous day in any positive-UTC-offset
 * timezone (e.g. a local Aug 1 00:00 in UTC+4 becomes "2026-07-31").
 */
export function toLocalYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Formats a date string or Date object into a localized date string.
 *
 * @param dateInput The date to format (string, Date, number, or null/undefined).
 * @param locale The locale string (e.g., 'en-US', 'ar-SA'). Defaults to browser's locale.
 * @param options Intl.DateTimeFormat options.
 * @returns A formatted date string or a fallback string ('---').
 */
export const formatDate = (
  dateInput: string | Date | number | null | undefined,
  locale?: string, // Example: 'ar-SA' for Arabic (Saudi Arabia)
  options?: Intl.DateTimeFormatOptions,
): string => {
  if (!dateInput) return "---";

  let dateToFormat: Date;
  if (typeof dateInput === "string") {
    // Attempt to parse common ISO-like formats (YYYY-MM-DD, YYYY-MM-DDTHH:mm:ss)
    // date-fns parseISO is more robust if you have it: dateToFormat = parseISO(dateInput);
    dateToFormat = new Date(
      dateInput.includes("T") ? dateInput : dateInput + "T00:00:00",
    ); // Add time to avoid timezone issues for YYYY-MM-DD
  } else if (dateInput instanceof Date) {
    dateToFormat = dateInput;
  } else if (typeof dateInput === "number") {
    dateToFormat = new Date(dateInput);
  } else {
    return "---";
  }

  if (isNaN(dateToFormat.getTime())) {
    // Check for invalid date
    console.warn("formatDate received an invalid date input:", dateInput);
    return "---";
  }

  const defaultOptions: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "short", // 'long', 'numeric', '2-digit'
    day: "numeric", // '2-digit'
    ...options, // Merge with user-provided options
  };

  try {
    // If no locale is provided, Intl.DateTimeFormat uses the browser's default locale.
    return new Intl.DateTimeFormat(locale, defaultOptions).format(dateToFormat);
  } catch (e) {
    console.error("Error formatting date:", e, "Input:", dateInput);
    // Fallback to simpler formatting if Intl fails for some reason
    return dateToFormat.toLocaleDateString();
  }
};

/**
 * Decimal places to display for money amounts, per currency — drives useFormatCurrency.
 * SDG (Sudanese Pound) traditionally shows whole amounts only; OMR (Omani Rial) uses
 * 3 decimals (its smallest unit is 1/1000, the baisa); USD uses the usual 2 (cents).
 */
export const CURRENCY_DECIMALS: Record<string, number> = {
  SDG: 0,
  OMR: 3,
  USD: 2,
};

export type CurrencyCode = keyof typeof CURRENCY_DECIMALS;

/** Arabic display labels for the system currency, keyed by ISO code. */
export const CURRENCY_LABELS: Record<string, string> = {
  SDG: "SDG — جنيه سوداني",
  OMR: "OMR — ريال عماني",
  USD: "USD — دولار أمريكي",
};

/**
 * App-wide default currency, kept in sync with the "currency_symbol" / "currency_code"
 * settings by SettingsContext as soon as they're fetched (see setDefaultCurrency below).
 * Lets every call site that doesn't pass an explicit currency — including the many pages
 * that import `formatCurrency` directly instead of the settings-aware `useFormatCurrency`
 * hook — automatically reflect the admin's chosen system currency, with no per-file changes.
 */
let defaultCurrencySymbol = "SDG";
let defaultCurrencyDecimals = CURRENCY_DECIMALS.SDG;

/** Called by SettingsContext whenever settings are loaded/updated. */
export function setDefaultCurrency(symbol: string | undefined | null, code?: string | null): void {
  defaultCurrencySymbol = symbol || "SDG";
  defaultCurrencyDecimals = (code && CURRENCY_DECIMALS[code]) ?? defaultCurrencyDecimals;
}

/**
 * Formats a number as a currency string.
 *
 * @param value The number to format.
 * @param locale The locale string (e.g., 'en-US', 'ar-SA'). Defaults to browser's locale.
 * @param currencySymbolOrCode The currency symbol (e.g., 'ريال', '$') or ISO 4217 currency code
 *   (e.g., 'USD', 'EUR', 'SAR'). Defaults to the system currency configured in Settings.
 * @param options Intl.NumberFormat options for currency.
 * @returns A formatted currency string or a fallback string ('---').
 */
export const formatCurrency = (
  value: string | number | null | undefined,
  locale?: string, // Example: 'ar-SA' for Arabic (Saudi Arabia)
  currencySymbolOrCode?: string,
  options?: Intl.NumberFormatOptions,
): string => {
  if (value === null || value === undefined) return "---";

  const numberValue = Number(value);
  if (isNaN(numberValue)) {
    console.warn("formatCurrency received a non-numeric value:", value);
    return "---";
  }

  // No explicit currency passed by the caller — fall back to the system currency.
  const usingDefaultCurrency = currencySymbolOrCode === undefined;
  const symbolOrCode = currencySymbolOrCode ?? defaultCurrencySymbol;

  // Check if symbolOrCode is a 3-letter currency code (like USD, SAR, EUR)
  const isCurrencyCode = /^[A-Z]{3}$/.test(symbolOrCode);

  if (isCurrencyCode) {
    const decimals = usingDefaultCurrency
      ? defaultCurrencyDecimals
      : (CURRENCY_DECIMALS[symbolOrCode] ?? 0);

    // Use Intl.NumberFormat for standard currency codes
    const defaultOptions: Intl.NumberFormatOptions = {
      style: "currency",
      currency: symbolOrCode,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    };

    // Merge options properly - user options should override defaults
    const finalOptions = {
      ...defaultOptions,
      ...options,
    };

    try {
      // If no locale is provided, Intl.NumberFormat uses the browser's default locale.
      return new Intl.NumberFormat(locale, finalOptions).format(numberValue);
    } catch (e) {
      console.error(
        "Error formatting currency:",
        e,
        "Value:",
        value,
        "Currency:",
        symbolOrCode,
      );
      // Fallback to simpler formatting if Intl fails
      return `${symbolOrCode} ${formatNumber(numberValue)}`;
    }
  } else {
    // For custom currency symbols (like "ريال", "$"), format manually
    const formattedNumber = formatNumber(
      numberValue,
      options?.maximumFractionDigits ?? (usingDefaultCurrency ? defaultCurrencyDecimals : 0),
    );
    // RTL-aware: Put symbol after number for Arabic, before for English
    const isRTL =
      locale?.startsWith("ar") || document.documentElement.dir === "rtl";
    return isRTL
      ? `${formattedNumber} ${symbolOrCode}`
      : `${symbolOrCode} ${formattedNumber}`;
  }
};

/**
 * Format date as dd,mm,yyyy (e.g., 15,01,2025)
 */
export const formatDateDDMMYYYY = (
  dateInput: string | Date | number | null | undefined,
): string => {
  if (!dateInput) return "---";

  let dateToFormat: Date;
  if (typeof dateInput === "string") {
    dateToFormat = new Date(
      dateInput.includes("T") ? dateInput : dateInput + "T00:00:00",
    );
  } else if (dateInput instanceof Date) {
    dateToFormat = dateInput;
  } else if (typeof dateInput === "number") {
    dateToFormat = new Date(dateInput);
  } else {
    return "---";
  }

  if (isNaN(dateToFormat.getTime())) {
    console.warn(
      "formatDateDDMMYYYY received an invalid date input:",
      dateInput,
    );
    return "---";
  }

  const day = String(dateToFormat.getDate()).padStart(2, "0");
  const month = String(dateToFormat.getMonth() + 1).padStart(2, "0");
  const year = dateToFormat.getFullYear();

  return `${day},${month},${year}`;
};
