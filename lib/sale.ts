// The storewide sale.
//
// The sale price is worked out from the real price whenever one is read — the
// storefront in lib/products.ts, the charge in app/api/checkout. Nothing is
// written to the products table, so the sale ends by itself at `endsAt` and
// every price goes back to what the admin entered.
//
// To run another one, change the values below. To stop one early, set `endsAt`
// to a time that has passed.

export interface Sale {
  name: { en: string; zh: string }
  percentOff: number
  startsAt: Date
  endsAt: Date
  /** The last day of the sale: as shoppers read it, and as a date for search engines. */
  lastDay: { en: string; zh: string; iso: string }
}

export const STOREWIDE_SALE: Sale = {
  name: { en: 'New Year sale', zh: '新年优惠' },
  percentOff: 10,
  startsAt: new Date('2026-12-31T00:00:00Z'),
  // End of January 31, 2027 in US Pacific time (UTC-8), so the day has ended in
  // every state we ship to.
  endsAt: new Date('2027-02-01T08:00:00Z'),
  lastDay: { en: 'Jan 31', zh: '1 月 31 日', iso: '2027-01-31' },
}

/** The sale running at `now`, or null. */
export function activeSale(now: Date = new Date(), sale: Sale = STOREWIDE_SALE): Sale | null {
  const time = now.getTime()
  return time >= sale.startsAt.getTime() && time < sale.endsAt.getTime() ? sale : null
}

/** `price` with the sale taken off, to the cent. Without a sale, `price` itself. */
export function salePrice(price: number, sale: Sale | null): number {
  if (!sale) return price
  return Math.round((Math.round(price * 100) * (100 - sale.percentOff)) / 100) / 100
}

/** The line for the bar at the top of the site. */
export function saleNotice(sale: Sale, zh: boolean): string {
  return zh
    ? `${sale.name.zh}：全场减 ${sale.percentOff}%，${sale.lastDay.zh}截止`
    : `${sale.name.en}: ${sale.percentOff}% off everything through ${sale.lastDay.en}`
}
