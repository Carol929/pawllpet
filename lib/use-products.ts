'use client'

import { useState, useEffect, useMemo } from 'react'
import { Product } from '@/lib/product-types'

/**
 * A product list the server already fetched for a given set of params. When the
 * hook is called with the same params it starts with this data instead of an
 * empty list + a fetch, so the first render (including the server render) shows
 * products.
 */
export type InitialProducts = {
  params: Record<string, string>
  products: Product[]
  total: number
}

/** Order-independent identity for a params object. */
export function productsKey(params?: Record<string, string>): string {
  return JSON.stringify(Object.entries(params || {}).sort(([a], [b]) => a.localeCompare(b)))
}

/**
 * @param params  query params for GET /api/products
 * @param initial server-loaded result; used instead of a request while the params match
 * @param enabled pass false to skip the request entirely (the caller is showing something else)
 */
export function useProducts(params?: Record<string, string>, initial?: InitialProducts, enabled: boolean = true) {
  const key = useMemo(() => productsKey(params), [params])
  const initialKey = useMemo(() => (initial ? productsKey(initial.params) : null), [initial])
  const seeded = initial !== undefined && initialKey === key

  const [products, setProducts] = useState<Product[]>(seeded ? initial.products : [])
  const [total, setTotal] = useState(seeded ? initial.total : 0)
  const [loading, setLoading] = useState(enabled && !seeded)

  useEffect(() => {
    if (!enabled) {
      setLoading(false)
      return
    }
    // The server already loaded this exact query: use it, no request.
    if (initial && initialKey === key) {
      setProducts(initial.products)
      setTotal(initial.total)
      setLoading(false)
      return
    }
    // Ignore a response that arrives after the params changed again; without
    // this a slow earlier request could overwrite the list for the current one.
    let stale = false
    setLoading(true)
    const qs = new URLSearchParams(params || {}).toString()
    fetch(`/api/products${qs ? `?${qs}` : ''}`)
      .then(r => r.json())
      .then(data => {
        if (stale) return
        if (data && typeof data === 'object' && 'products' in data) {
          setProducts(data.products)
          setTotal(data.total || 0)
        } else if (Array.isArray(data)) {
          setProducts(data)
          setTotal(data.length)
        } else {
          setProducts([])
          setTotal(0)
        }
        setLoading(false)
      })
      .catch(() => {
        if (stale) return
        setProducts([]); setTotal(0); setLoading(false)
      })
    return () => { stale = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, initialKey, enabled])

  return { products, total, loading }
}
