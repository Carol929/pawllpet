'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useCart, cartItemKey } from '@/lib/cart-context'
import type { Product } from '@/lib/product-types'

export type CartLine = Product & {
  key: string
  quantity: number
  unitPrice: number
  variantName?: string
  variantIndex?: number
  outOfStock: boolean
}

/**
 * The cart joined with live product data. Shared by the cart page and the cart
 * drawer so both price, name and grey out a line the same way.
 *
 * `enabled: false` skips the request (the drawer is closed).
 */
export function useCartLines(enabled = true) {
  const { items, loaded } = useCart()
  const [productMap, setProductMap] = useState<Record<string, Product>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  // Quantities change often; only a different set of products needs a request.
  const ids = useMemo(() => Array.from(new Set(items.map((i) => i.productId))).sort().join(','), [items])

  useEffect(() => {
    if (!loaded || !enabled) return
    if (!ids) { setLoading(false); setError(false); return }
    let stale = false
    fetch(`/api/products?ids=${ids}`)
      .then((r) => {
        if (!r.ok) throw new Error('products fetch failed')
        return r.json()
      })
      .then((data) => {
        if (stale) return
        const products: Product[] = data.products || data || []
        setProductMap(Object.fromEntries(products.map((p) => [p.id, p])))
        setError(false)
        setLoading(false)
      })
      .catch(() => {
        if (stale) return
        setError(true)
        setLoading(false)
      })
    return () => { stale = true }
  }, [ids, loaded, enabled, attempt])

  const lines = useMemo<CartLine[]>(() => items.flatMap((item) => {
    const p = productMap[item.productId]
    if (!p) return []
    // Prefer the live variant price/name so the cart reflects the current DB
    // price (which is what checkout will charge), not a stale add-time value.
    const live = item.variantIndex !== undefined ? p.variants?.[item.variantIndex] : undefined
    return [{
      ...p,
      key: cartItemKey(item.productId, item.variantIndex),
      quantity: item.quantity,
      unitPrice: live?.price ?? item.variantPrice ?? p.price,
      variantName: live?.name ?? item.variantName,
      variantIndex: item.variantIndex,
      outOfStock: p.stock !== undefined && p.stock === 0,
    }]
  }), [items, productMap])

  // Items whose products are genuinely gone. Only trust this when the request
  // succeeded: a network failure must not be reported as "no longer available",
  // which once let a single tap erase the whole cart.
  const unavailable = useMemo(
    () => (!loading && !error ? items.filter((i) => !productMap[i.productId]) : []),
    [items, productMap, loading, error],
  )

  const retry = useCallback(() => { setLoading(true); setAttempt((n) => n + 1) }, [])

  return { items, lines, unavailable, loading: !loaded || loading, error, retry }
}

/** The checkout page reads which lines to buy from here. */
export function rememberCheckoutSelection(keys: string[]) {
  sessionStorage.setItem('checkout-selected', JSON.stringify(keys))
}
