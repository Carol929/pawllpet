'use client'

import { useMemo, useState } from 'react'
import type { Product } from '@/lib/product-types'
import { findVariant, optionValues, readVariantOptions, startingVariant } from '@/lib/variant-options'

/**
 * Which variant is picked. The pattern/colour starts on the one in the listing
 * photo; a size never starts picked when there is more than one, because a
 * wrong size quietly chosen for the customer is a parcel that comes back.
 */
export function useVariantChoice(product: Product) {
  const variants = useMemo(() => product.variants ?? [], [product.variants])
  const options = useMemo(() => readVariantOptions(variants.map((v) => v.name)), [variants])
  const [picked, setPicked] = useState<(string | null)[]>(() => {
    const start = startingVariant(variants, product.price)
    if (start === null) return []
    return options.parts[start].map((value, level) => (options.labels[level] === 'size' || options.labels[level] === 'set' ? null : value))
  })

  // A choice with a single possible value makes itself.
  const values = options.labels.map((_, level) => {
    const available = optionValues(options, level, picked[0] ?? undefined)
    const own = picked[level]
    if (own && available.includes(own)) return own
    return available.length === 1 ? available[0] : null
  })

  const index = variants.length === 0 ? null : findVariant(options, values)
  const missing = variants.length > 0 && index === null ? options.labels[values.findIndex((v) => v === null)] : null
  const pick = (level: number, value: string) =>
    setPicked((prev) => options.labels.map((_, l) => (l === level ? value : prev[l] ?? null)))

  // Before a size is picked, show the photo and price of the first match.
  const shown = index ?? (values[0] ? options.parts.findIndex((p) => p[0] === values[0]) : startingVariant(variants, product.price))

  return {
    options,
    values,
    pick,
    /** Position in product.variants, or null while something still has to be picked. */
    index,
    variant: index === null ? undefined : variants[index],
    /** The variant whose photo and price to show meanwhile. */
    shownVariant: shown === null ? undefined : variants[shown],
    /** The choice still to be made, if any. */
    missing,
  }
}

export type VariantChoice = ReturnType<typeof useVariantChoice>
