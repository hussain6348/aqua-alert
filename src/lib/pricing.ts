export const CUSTOM_PRICE_LABELS = [
  'Price on Meeting',
  'Price on Interaction',
  'Custom Quote',
] as const;

export type CustomPriceLabel = (typeof CUSTOM_PRICE_LABELS)[number];

export const CUSTOM_CURRENCY_CODE = 'CUSTOM';

export interface PricedServiceLike {
  price?: number | string | null;
  currency?: string | null;
  currencySymbol?: string | null;
  currency_symbol?: string | null;
}

/** Returns true when a service uses custom/non-fixed pricing rather than a fixed numeric price. */
export function isCustomPricedService(service: PricedServiceLike | null | undefined): boolean {
  if (!service) return false;
  if (String(service.currency || '').trim().toUpperCase() === CUSTOM_CURRENCY_CODE) {
    return true;
  }
  const sym = String(service.currencySymbol || service.currency_symbol || '').trim();
  if ((CUSTOM_PRICE_LABELS as readonly string[]).includes(sym)) {
    return true;
  }
  if (typeof service.price === 'string') {
    const trimmed = service.price.trim();
    if (trimmed !== '' && isNaN(Number(trimmed))) {
      return true;
    }
  }
  return false;
}

/** Returns the display label for a custom-priced service without any currency prefix. */
export function getCustomPriceLabel(service: PricedServiceLike | null | undefined): string {
  const sym = String(service?.currencySymbol || service?.currency_symbol || '').trim();
  if (sym && sym !== CUSTOM_CURRENCY_CODE) return sym;
  if (typeof service?.price === 'string') {
    const trimmed = service.price.trim();
    if (trimmed !== '' && isNaN(Number(trimmed))) return trimmed;
  }
  return 'Price on Meeting';
}

/** Formats a service price cleanly: custom-priced services return their label; fixed services include currency symbol. */
export function formatServicePrice(
  service: PricedServiceLike | null | undefined,
  fallbackSymbol = '$'
): string {
  if (!service) return `${fallbackSymbol}0`;
  if (isCustomPricedService(service)) {
    return getCustomPriceLabel(service);
  }
  const rawPrice = service.price;
  if (rawPrice === undefined || rawPrice === null || rawPrice === '') return '';
  const num = typeof rawPrice === 'number' ? rawPrice : parseFloat(String(rawPrice));
  const sym = service.currencySymbol || service.currency_symbol || fallbackSymbol;
  if (isNaN(num)) return String(rawPrice);
  const formatted = Number.isInteger(num) ? num.toLocaleString() : num.toFixed(2);
  return `${sym}${formatted}`;
}
