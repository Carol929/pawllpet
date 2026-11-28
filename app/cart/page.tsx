'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ShoppingCart, Trash2 } from 'lucide-react'
import { useCart } from '@/lib/cart-context'
import { useAuth } from '@/lib/auth-context'
import { Product } from '@/lib/product-types'
import { FreeShipBar } from '@/components/FreeShipBar'
import { FREE_STANDARD_THRESHOLD } from '@/lib/shipping-rates'
import './cart.css'

function itemKey(productId: string, variantIndex?: number) {
  return variantIndex !== undefined ? `${productId}:${variantIndex}` : productId
}

export default function CartPage() {
  const { items, updateQuantity, removeItem, loaded } = useCart()
  const { user } = useAuth()
  const router = useRouter()
  const [productMap, setProductMap] = useState<Record<string, Product>>({})
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [initialized, setInitialized] = useState(false)

  useEffect(() => {
    if (!loaded) return // wait for the cart to hydrate before deciding anything
    if (items.length === 0) { setLoading(false); return }
    const ids = items.map(i => i.productId).join(',')
    fetch(`/api/products?ids=${ids}`)
      .then(r => {
        if (!r.ok) throw new Error('products fetch failed')
        return r.json()
      })
      .then((data) => {
        const products: Product[] = data.products || data || []
        const map: Record<string, Product> = {}
        products.forEach(p => { map[p.id] = p })
        setProductMap(map)
        setFetchError(false)
        setLoading(false)
      })
      .catch(() => { setFetchError(true); setLoading(false) })
  }, [items, loaded])

  // Default: select all non-out-of-stock items
  useEffect(() => {
    if (loading || initialized) return
    const keys = new Set<string>()
    items.forEach(item => {
      const p = productMap[item.productId]
      const outOfStock = p && p.stock !== undefined && p.stock === 0
      if (!outOfStock && p) {
        keys.add(itemKey(item.productId, item.variantIndex))
      }
    })
    setSelected(keys)
    setInitialized(true)
  }, [loading, initialized, items, productMap])

  function toggleSelect(key: string) {
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  function toggleSelectAll() {
    const selectableKeys = cartProducts.filter(p => !p.outOfStock).map(p => itemKey(p.id, p.variantIndex))
    const allSelected = selectableKeys.every(k => selected.has(k))
    if (allSelected) {
      setSelected(new Set())
    } else {
      setSelected(new Set(selectableKeys))
    }
  }

  // Items whose products are genuinely gone (only trust this when the fetch
  // actually succeeded — a transient network failure must NOT be reported as
  // "no longer available", which previously let one tap erase the whole cart).
  const unavailableItems = !loading && !fetchError ? items.filter(item => !productMap[item.productId]) : []

  const cartProducts = items
    .map(item => {
      const p = productMap[item.productId]
      if (!p) return null
      // Prefer the live variant price/name so the cart reflects the current DB
      // price (which is what checkout will charge), not a stale add-time value.
      const liveVariant = p.variants && item.variantIndex !== undefined ? p.variants[item.variantIndex] : undefined
      const unitPrice = liveVariant?.price ?? item.variantPrice ?? p.price
      const variantName = liveVariant?.name ?? item.variantName
      const outOfStock = p.stock !== undefined && p.stock === 0
      return { ...p, quantity: item.quantity, unitPrice, variantName, variantIndex: item.variantIndex, outOfStock }
    })
    .filter(Boolean) as (Product & { quantity: number; unitPrice: number; variantName?: string; variantIndex?: number; outOfStock: boolean })[]

  const selectedProducts = cartProducts.filter(p => selected.has(itemKey(p.id, p.variantIndex)))
  const hasGift = selectedProducts.some(p => p.slug === 'quiz-gift')
  const paidSubtotal = selectedProducts.filter(p => p.slug !== 'quiz-gift').reduce((sum, p) => sum + p.unitPrice * p.quantity, 0)
  const subtotal = selectedProducts.reduce((sum, p) => sum + p.unitPrice * p.quantity, 0)
  const selectedCount = selectedProducts.reduce((sum, p) => sum + p.quantity, 0)
  const totalCount = cartProducts.reduce((sum, p) => sum + p.quantity, 0)
  // Shipping is quoted live at checkout (carrier, address and weight), so the
  // cart only states the one thing it knows for sure: standard is free at or
  // above the order threshold.
  const freeShipping = subtotal >= FREE_STANDARD_THRESHOLD
  const giftBlocked = hasGift && paidSubtotal < 10

  const hasOutOfStock = selectedProducts.some(p => p.outOfStock)
  const selectableKeys = cartProducts.filter(p => !p.outOfStock).map(p => itemKey(p.id, p.variantIndex))
  const allSelected = selectableKeys.length > 0 && selectableKeys.every(k => selected.has(k))

  function handleCheckout() {
    if (!user) { router.push('/auth?tab=login&redirect=%2Fcart'); return }
    if (giftBlocked || hasOutOfStock || selectedCount === 0) { return }
    // Store selected item keys for checkout page
    const selectedKeys = Array.from(selected)
    sessionStorage.setItem('checkout-selected', JSON.stringify(selectedKeys))
    router.push('/checkout')
  }

  if (!loaded || loading) return <main className="container page-stack"><h1 className="cart-title">Shopping Bag</h1><p>Loading...</p></main>

  // Products failed to load but the cart isn't empty — offer a retry instead of
  // falsely showing an empty bag / "no longer available".
  if (fetchError && items.length > 0) {
    return (
      <main className="container page-stack">
        <h1 className="cart-title">Shopping Bag</h1>
        <div className="cart-empty">
          <ShoppingCart size={56} strokeWidth={1} className="cart-empty-icon" />
          <h2>We couldn&apos;t load your bag</h2>
          <p>Please check your connection and try again — nothing has been removed.</p>
          <button className="cart-empty-link" onClick={() => window.location.reload()}>RETRY</button>
        </div>
      </main>
    )
  }

  if (cartProducts.length === 0) {
    return (
      <main className="container page-stack">
        <h1 className="cart-title">Shopping Bag</h1>
        <div className="cart-empty">
          <ShoppingCart size={56} strokeWidth={1} className="cart-empty-icon" />
          <h2>Your Bag is Empty</h2>
          <Link href="/" className="cart-empty-link">CONTINUE SHOPPING</Link>
        </div>
      </main>
    )
  }

  return (
    <main className="container page-stack">
      <h1 className="cart-title">Shopping Bag ({totalCount})</h1>
      {unavailableItems.length > 0 && (
        <div className="cart-unavailable-notice">
          {unavailableItems.length} {unavailableItems.length === 1 ? 'item is' : 'items are'} no longer available.
          <button onClick={() => unavailableItems.forEach(i => removeItem(i.productId, i.variantIndex))}>Remove {unavailableItems.length === 1 ? 'it' : 'them'}</button>
        </div>
      )}
      <div className="cart-layout">
        <div className="cart-items">
          <div className="cart-select-all">
            <label className="cart-checkbox-label">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={toggleSelectAll}
                className="cart-checkbox"
              />
              Select All
            </label>
          </div>
          {cartProducts.map((p) => {
            const key = itemKey(p.id, p.variantIndex)
            const isSelected = selected.has(key)
            return (
              <div key={key} className={`cart-item ${p.outOfStock ? 'cart-item--out-of-stock' : ''} ${!isSelected && !p.outOfStock ? 'cart-item--unselected' : ''}`}>
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => toggleSelect(key)}
                  disabled={p.outOfStock}
                  className="cart-checkbox"
                />
                <Link href={`/products/${p.slug}`}><Image src={p.image} alt={p.name} width={100} height={100} sizes="100px" className="cart-item-image" /></Link>
                <div className="cart-item-info">
                  <Link href={`/products/${p.slug}`} className="cart-item-name cart-item-link">{p.name}</Link>
                  {p.variantName && <div className="cart-item-variant">{p.variantName}</div>}
                  <div className="cart-item-category">{p.category.replace('-', ' ')}</div>
                  {p.outOfStock && <div className="cart-item-out-of-stock">Out of Stock</div>}
                </div>
                <div className="qty-selector">
                  <button className="qty-btn" onClick={() => updateQuantity(p.id, p.quantity - 1, p.variantIndex)} disabled={p.quantity <= 1}>−</button>
                  <span className="qty-value">{p.quantity}</span>
                  <button className="qty-btn" onClick={() => updateQuantity(p.id, p.quantity + 1, p.variantIndex)}>+</button>
                </div>
                <div className="cart-item-price">${(p.unitPrice * p.quantity).toFixed(2)}</div>
                <button className="cart-item-remove" onClick={() => removeItem(p.id, p.variantIndex)}><Trash2 size={16} /></button>
              </div>
            )
          })}
        </div>

        <div className="cart-summary">
          <div className="cart-summary-title">Order Summary</div>
          <div className="cart-summary-row"><span>Subtotal ({selectedCount} items)</span><span>${subtotal.toFixed(2)} USD</span></div>
          <div className="cart-summary-row"><span>Shipping</span><span>{selectedCount === 0 ? '—' : freeShipping ? 'FREE' : 'Calculated at checkout'}</span></div>
          <div className="cart-summary-row"><span>Tax</span><span>Calculated at checkout</span></div>
          <hr className="cart-summary-divider" />
          <div className="cart-summary-total">
            <span className="cart-summary-total-label">Estimated total({selectedCount})</span>
            <span><span className="cart-summary-total-price">${subtotal.toFixed(2)}</span><span className="cart-summary-currency">USD</span></span>
          </div>
          {giftBlocked && (
            <div className="cart-gift-warning">🎁 Spend ${(10 - paidSubtotal).toFixed(2)} more to redeem your free gift!</div>
          )}
          {hasOutOfStock && (
            <div className="cart-gift-warning">Remove out-of-stock items before checking out.</div>
          )}
          {selectedCount > 0 && <FreeShipBar subtotal={subtotal} />}
          <button className="cart-checkout-btn" onClick={handleCheckout} disabled={giftBlocked || hasOutOfStock || selectedCount === 0}>
            {selectedCount === 0 ? 'SELECT ITEMS TO CHECK OUT' : 'CHECK OUT'}
          </button>
        </div>
      </div>
    </main>
  )
}
