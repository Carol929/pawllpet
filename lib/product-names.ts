/**
 * Product names carry details that help on the product page and in search
 * results ("Luxury Velvet Dog Collar, Gold-Tone Metal Buckle, Adjustable Neck
 * Strap") but wrap to three lines on a card. Lists show the first part.
 */
const SEPARATORS = /\s+--?\s+|\s+[–—|]\s+|,\s+|\s+with\s+/i

/** Names up to this length fit on a card as they are. */
const FITS = 26

export function cardName(name: string): string {
  const full = name.trim()
  // " -- " always introduces a detail ("Dog Balls -- Popcorn Foam"); the other
  // separators only matter once the name is too long.
  const first = (full.length <= FITS ? full.split(/\s+--\s+/)[0] : full.split(SEPARATORS)[0]).trim()
  // A single leftover word ("Collar") says less than the full name.
  return first.split(/\s+/).length >= 2 ? first : full
}

/** " -- " is how a dash gets typed in the admin; show a real one. */
export const tidyDashes = (text: string): string => text.replace(/\s+--\s+/g, ' – ')

/** What was cut off, for a quieter second line; empty when nothing was. */
export function cardDetail(name: string): string {
  const full = name.trim()
  const short = cardName(full)
  if (short === full) return ''
  return full.slice(short.length).replace(/^[\s,|–—-]+/, '').trim()
}
