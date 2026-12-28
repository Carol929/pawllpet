/**
 * Turns flat variant names into the choices a shopper actually makes.
 *
 * The admin stores one name per variant ("Sunrise — L Collar + Leash",
 * "Florida Medium", "Brown — M"). Listing those as they are makes a customer
 * scan every combination; split up, they pick a pattern and then a size.
 *
 * Pure functions. Variants are only ever referred to by their position, which
 * is what the cart, checkout and orders store.
 */

export type OptionLabel = 'color' | 'pattern' | 'size' | 'set' | 'style'

export type VariantOptions = {
  /** One or two choices, in the order they are made. */
  labels: OptionLabel[]
  /** Per variant (same order as the product's variants), one value per label. */
  parts: string[][]
}

const DASH = /\s+(?:—|–|--|-)\s+/
const SIZE = '(?:XXS|XS|S|M|L|XL|XXL|(?:Extra[ -])?Small|Medium|(?:Extra[ -])?Large)'
const IS_SIZE = new RegExp(`^${SIZE}$`, 'i')
const TRAILING_SIZE = new RegExp(`^(.+?)\\s+(${SIZE})$`, 'i')
const COLOR_WORD =
  /\b(black|white|brown|coffee|orange|blue|pink|cream|ivory|gr[ae]y|khaki|taupe|yellow|green|red|purple|lime|teal|beige|gold|silver)\b/i

function split(name: string): string[] {
  const byDash = name.trim().split(DASH)
  if (byDash.length === 2 && byDash[0] && byDash[1]) return byDash.map((s) => s.trim())
  const bySize = name.trim().match(TRAILING_SIZE)
  return bySize ? [bySize[1], bySize[2]] : [name.trim()]
}

/** What to call a group of values. `next` is the label of the choice after it. */
function labelFor(values: string[], next?: OptionLabel): OptionLabel {
  if (values.every((v) => IS_SIZE.test(v))) return 'size'
  if (values.every((v) => /\+|\bset\b/i.test(v))) return 'set'
  if (values.filter((v) => COLOR_WORD.test(v)).length * 2 >= values.length) return 'color'
  return next === 'size' || next === 'set' ? 'pattern' : 'style'
}

export function readVariantOptions(names: string[]): VariantOptions {
  const pairs = names.map(split)
  const splits =
    pairs.length > 1 &&
    pairs.every((p) => p.length === 2) &&
    new Set(pairs.map((p) => p.join('\n'))).size === pairs.length
  if (!splits) return { labels: [labelFor(names)], parts: names.map((n) => [n.trim()]) }
  const second = labelFor(pairs.map((p) => p[1]))
  return { labels: [labelFor(pairs.map((p) => p[0]), second), second], parts: pairs }
}

/** The distinct values of one choice, limited to those that go with `first`. */
export function optionValues(options: VariantOptions, level: number, first?: string): string[] {
  const rows = level === 0 ? options.parts : options.parts.filter((p) => p[0] === first)
  return [...new Set(rows.map((p) => p[level]))]
}

/** Position of the variant with exactly these values, or null. */
export function findVariant(options: VariantOptions, values: (string | null | undefined)[]): number | null {
  const i = options.parts.findIndex((p) => p.every((value, level) => value === values[level]))
  return i === -1 ? null : i
}

type VariantLike = { price: number; stock: number; imageIndex?: number | null }

/**
 * The variant a product page opens on: in stock, at the price the listing
 * showed, matching the listing photo — in that order of importance.
 */
export function startingVariant(variants: VariantLike[], listedPrice: number): number | null {
  if (variants.length === 0) return null
  const score = (v: VariantLike) =>
    (v.stock > 0 ? 4 : 0) + (v.price === listedPrice ? 2 : 0) + ((v.imageIndex ?? 0) === 0 ? 1 : 0)
  return variants.reduce((best, v, i) => (score(v) > score(variants[best]) ? i : best), 0)
}

const LETTER: Record<string, string> = {
  'extra small': 'XS', small: 'S', medium: 'M', large: 'L', 'extra large': 'XL',
}

/** "Florida Medium" → "M", "Brown — L" → "L", "Orange" → null. */
export function sizeLetter(name: string): string | null {
  const parts = split(name)
  const last = parts[parts.length - 1]
  if (!IS_SIZE.test(last)) return null
  return LETTER[last.toLowerCase().replace('-', ' ')] ?? last.toUpperCase()
}
