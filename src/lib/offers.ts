/**
 * Paid offers that the current Dodo checkout and webhook can actually fulfil.
 *
 * Only the monthly Pro subscription is wired up: `/api/checkout` sells the single
 * `DODO_PAYMENTS_PRODUCT_ID` product and the webhook grants Pro for subscription
 * events on that product. Any other offer must stay hidden until it has its own
 * product, checkout mapping and entitlement (see CHANGES.md).
 */
export const PRO_MONTHLY_OFFER = {
  id: "pro-monthly",
  name: "SpeakCoach Pro",
  priceLabel: "₹299",
  currency: "INR",
  interval: "month",
  intervalLabel: "per month",
  billingNote: "Billed monthly via Dodo Payments. Cancel anytime.",
} as const;

export type SupportedOfferId = typeof PRO_MONTHLY_OFFER.id;

/** Offers that were advertised before launch but have no checkout/entitlement yet. */
export const HIDDEN_OFFERS = {
  "interview-pack": "Interview Prep pack (₹99 for 10 sessions)",
  "pro-6mo": "Six-month Pro plan (₹1,499)",
} as const;

export function isSupportedOffer(id: string | undefined): id is SupportedOfferId {
  return id === PRO_MONTHLY_OFFER.id;
}

export function hiddenOfferLabel(id: string | undefined): string | null {
  if (!id || !Object.prototype.hasOwnProperty.call(HIDDEN_OFFERS, id)) return null;
  return HIDDEN_OFFERS[id as keyof typeof HIDDEN_OFFERS];
}
