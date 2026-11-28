// Holiday order-by notice for the header banner.
//
// The Postal Service recommends mailing USPS Ground Advantage packages by
// December 17, 2026 for delivery before Christmas in the contiguous US
// (usps.com/holiday). We ask for orders three days earlier to leave time to
// pack, and the notice retires itself when that day ends.

/** End of Monday, December 14, 2026 in US Eastern time (UTC-5). */
export const HOLIDAY_ORDER_BY = new Date('2026-12-15T05:00:00Z')

export const HOLIDAY_NOTICE = 'For arrival before Christmas, order by Dec 14'

/** The notice to show at `now`, or null once the order-by date has passed. */
export function holidayShippingNotice(now: Date): string | null {
  return now.getTime() < HOLIDAY_ORDER_BY.getTime() ? HOLIDAY_NOTICE : null
}
