'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useCart } from '@/lib/cart-context'
import { useAuth } from '@/lib/auth-context'
import { useLocale } from '@/lib/i18n'
import { rememberCheckoutSelection, useCartLines } from '@/lib/use-cart-lines'
import { cardName } from '@/lib/product-names'
import { FreeShipBar } from '@/components/FreeShipBar'
import { FREE_STANDARD_THRESHOLD } from '@/lib/shipping-rates'
import './cart.css'

const GIFT_SLUG = 'quiz-gift'
const GIFT_MIN_SPEND = 10

export default function CartPage() {
  const { updateQuantity, removeItem } = useCart()
  const { user } = useAuth()
  const { locale } = useLocale()
  const router = useRouter()
  const zh = locale === 'zh'
  const { items, lines, unavailable, loading, error, retry } = useCartLines()
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [initialized, setInitialized] = useState(false)

  // Start with everything that can be bought ticked.
  useEffect(() => {
    if (loading || error || initialized) return
    setSelected(new Set(lines.filter((l) => !l.outOfStock).map((l) => l.key)))
    setInitialized(true)
  }, [loading, error, initialized, lines])

  function toggleSelect(key: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const selectableKeys = lines.filter((l) => !l.outOfStock).map((l) => l.key)
  const allSelected = selectableKeys.length > 0 && selectableKeys.every((k) => selected.has(k))
  const chosen = lines.filter((l) => selected.has(l.key))
  const hasGift = chosen.some((l) => l.slug === GIFT_SLUG)
  const paidSubtotal = chosen.filter((l) => l.slug !== GIFT_SLUG).reduce((sum, l) => sum + l.unitPrice * l.quantity, 0)
  const subtotal = chosen.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0)
  const selectedCount = chosen.reduce((sum, l) => sum + l.quantity, 0)
  const totalCount = lines.reduce((sum, l) => sum + l.quantity, 0)
  // Shipping is quoted live at checkout (carrier, address and weight), so the
  // cart only states the one thing it knows for sure: standard is free at or
  // above the order threshold.
  const freeShipping = subtotal >= FREE_STANDARD_THRESHOLD
  const giftBlocked = hasGift && paidSubtotal < GIFT_MIN_SPEND
  const hasOutOfStock = chosen.some((l) => l.outOfStock)

  function handleCheckout() {
    if (!user) { router.push('/auth?tab=login&redirect=%2Fcart'); return }
    if (giftBlocked || hasOutOfStock || selectedCount === 0) return
    rememberCheckoutSelection(chosen.map((l) => l.key))
    router.push('/checkout')
  }

  const title = zh ? '购物袋' : 'Your bag'

  if (loading) {
    return (
      <main className="container bag">
        <h1 className="page-title">{title}</h1>
        <div className="bag-loading" role="status" aria-label={zh ? '加载中' : 'Loading'}>
          {[0, 1].map((i) => <div key={i} className="bag-line"><span className="skeleton-image" /><span className="skeleton-line" /></div>)}
        </div>
      </main>
    )
  }

  // The products failed to load but the bag isn't empty: offer a retry instead
  // of falsely showing an empty bag or "no longer available".
  if (error && items.length > 0) {
    return (
      <main className="container closing">
        <h1>{zh ? '购物袋没有加载出来' : 'We couldn’t load your bag'}</h1>
        <p>{zh ? '请检查网络后重试，商品都还在。' : 'Please check your connection and try again. Nothing has been removed.'}</p>
        <button type="button" className="btn-primary" onClick={retry}>{zh ? '重试' : 'Try again'}</button>
      </main>
    )
  }

  if (lines.length === 0) {
    return (
      <main className="container closing">
        <h1>{zh ? '购物袋还是空的' : 'Your bag is empty'}</h1>
        {unavailable.length > 0 && <p>{zh ? '之前加入的商品已经下架。' : 'The items you saved are no longer available.'}</p>}
        <div className="closing-actions">
          <Link href="/best-sellers" className="btn-primary">{zh ? '看看热销商品' : 'Shop best sellers'}</Link>
          {!user && <Link href="/auth?tab=login&redirect=%2Fcart" className="btn-secondary">{zh ? '登录' : 'Log in'}</Link>}
        </div>
      </main>
    )
  }

  return (
    <main className="container bag">
      <h1 className="page-title">{title} <span>({totalCount})</span></h1>
      {unavailable.length > 0 && (
        <div className="notice">
          <p>{zh ? `有 ${unavailable.length} 件商品已经下架。` : `${unavailable.length} ${unavailable.length === 1 ? 'item is' : 'items are'} no longer available.`}</p>
          <button type="button" className="text-link" onClick={() => unavailable.forEach((i) => removeItem(i.productId, i.variantIndex))}>{zh ? '移除' : 'Remove'}</button>
        </div>
      )}
      <div className="bag-layout">
        <div>
          <label className="bag-select-all">
            <input type="checkbox" checked={allSelected} onChange={() => setSelected(allSelected ? new Set() : new Set(selectableKeys))} />
            {zh ? '全选' : 'Select all'}
          </label>
          <ul className="bag-lines">
            {lines.map((l) => (
              <li key={l.key} className={`bag-line ${l.outOfStock ? 'bag-line--out' : ''} ${!selected.has(l.key) && !l.outOfStock ? 'bag-line--off' : ''}`}>
                <input
                  type="checkbox"
                  checked={selected.has(l.key)}
                  onChange={() => toggleSelect(l.key)}
                  disabled={l.outOfStock}
                  aria-label={zh ? `选择 ${l.name}` : `Include ${l.name} at checkout`}
                />
                <Link href={`/products/${l.slug}`} className="bag-line-img" tabIndex={-1} aria-hidden="true"><Image src={l.image} alt="" fill sizes="132px" /></Link>
                <div className="bag-line-info">
                  <Link href={`/products/${l.slug}`} className="bag-line-name">{cardName(l.name)}</Link>
                  {l.variantName && <span className="bag-line-variant">{l.variantName}</span>}
                  {l.outOfStock && <span className="bag-line-out">{zh ? '缺货' : 'Out of stock'}</span>}
                  <div className="bag-line-row">
                    <div className="qty">
                      <button type="button" onClick={() => updateQuantity(l.id, l.quantity - 1, l.variantIndex)} disabled={l.quantity <= 1} aria-label={zh ? '减少数量' : 'Decrease quantity'}>−</button>
                      <span aria-live="polite">{l.quantity}</span>
                      <button type="button" onClick={() => updateQuantity(l.id, l.quantity + 1, l.variantIndex)} aria-label={zh ? '增加数量' : 'Increase quantity'}>+</button>
                    </div>
                    <button type="button" className="drawer-line-remove" onClick={() => removeItem(l.id, l.variantIndex)}>{zh ? '移除' : 'Remove'}</button>
                  </div>
                </div>
                <span className="bag-line-price">${(l.unitPrice * l.quantity).toFixed(2)}</span>
              </li>
            ))}
          </ul>
        </div>

        <aside className="summary">
          <h2>{zh ? '订单小结' : 'Order summary'}</h2>
          <dl>
            <div><dt>{zh ? `小计（${selectedCount} 件）` : `Subtotal (${selectedCount} ${selectedCount === 1 ? 'item' : 'items'})`}</dt><dd>${subtotal.toFixed(2)}</dd></div>
            <div><dt>{zh ? '运费' : 'Shipping'}</dt><dd>{selectedCount === 0 ? '—' : freeShipping ? (zh ? '免费' : 'Free') : (zh ? '结账时计算' : 'Calculated at checkout')}</dd></div>
            <div><dt>{zh ? '税费' : 'Tax'}</dt><dd>{zh ? '结账时计算' : 'Calculated at checkout'}</dd></div>
            <div className="summary-total"><dt>{zh ? '预计合计' : 'Estimated total'}</dt><dd>${subtotal.toFixed(2)}</dd></div>
          </dl>
          {giftBlocked && (
            <p className="summary-note">{zh ? `再消费 $${(GIFT_MIN_SPEND - paidSubtotal).toFixed(2)} 就能领取赠品。` : `Spend $${(GIFT_MIN_SPEND - paidSubtotal).toFixed(2)} more to redeem your free gift.`}</p>
          )}
          {selectedCount > 0 && <FreeShipBar subtotal={subtotal} />}
          <button type="button" className="btn-primary" onClick={handleCheckout} disabled={giftBlocked || hasOutOfStock || selectedCount === 0}>
            {selectedCount === 0 ? (zh ? '请先选择商品' : 'Select items to check out') : (zh ? '去结账' : 'Check out')}
          </button>
        </aside>
      </div>
    </main>
  )
}
