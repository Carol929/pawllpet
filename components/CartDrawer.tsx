'use client'

import { useEffect, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { ShoppingBag, X } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/lib/auth-context'
import { useCart } from '@/lib/cart-context'
import { useLocale } from '@/lib/i18n'
import { rememberCheckoutSelection, useCartLines } from '@/lib/use-cart-lines'
import { cardName } from '@/lib/product-names'
import type { Product } from '@/lib/product-types'
import { FreeShipBar } from '@/components/FreeShipBar'

/** Bag drawer. Opens from the header icon and by itself after adding a product. */
export function CartDrawer() {
  const { drawerOpen, setDrawerOpen, updateQuantity, removeItem } = useCart()
  const { user } = useAuth()
  const { locale } = useLocale()
  const router = useRouter()
  const pathname = usePathname()
  const zh = locale === 'zh'
  // The bag and checkout pages already show all of this.
  const redundant = pathname === '/cart' || pathname === '/checkout'
  const open = drawerOpen && !redundant

  const { items, lines, loading, error, retry } = useCartLines(open)
  const [pairings, setPairings] = useState<Product[]>([])

  useEffect(() => { setDrawerOpen(false) }, [pathname, setDrawerOpen])

  // On a phone a message still on screen would sit over the checkout button.
  useEffect(() => { if (open) toast.dismiss() }, [open])

  useEffect(() => {
    if (!open || pairings.length > 0) return
    fetch('/api/products?isBestSeller=true&pageSize=12')
      .then((r) => r.json())
      .then((data) => setPairings(data.products || []))
      .catch(() => {})
  }, [open, pairings.length])

  const buyable = lines.filter((l) => !l.outOfStock)
  const subtotal = buyable.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0)
  const count = lines.reduce((sum, l) => sum + l.quantity, 0)
  const petTypes = new Set(lines.map((l) => l.petType))
  const suggestions = pairings
    .filter((p) => p.stock !== 0 && !items.some((i) => i.productId === p.id))
    // Don't offer a cat toy to someone who is only buying for a dog.
    .filter((p) => petTypes.has('Both') || p.petType === 'Both' || petTypes.has(p.petType))
    .slice(0, 2)

  const close = () => setDrawerOpen(false)

  function checkout() {
    rememberCheckoutSelection(buyable.map((l) => l.key))
    close()
    router.push('/checkout')
  }

  return (
    <Dialog.Root open={open} onOpenChange={setDrawerOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="drawer" aria-describedby={undefined}>
          <div className="drawer-head">
            <Dialog.Title>{zh ? '购物袋' : 'Your bag'}{count > 0 && <span> ({count})</span>}</Dialog.Title>
            <Dialog.Close className="icon-btn" aria-label={zh ? '关闭' : 'Close'}><X size={22} strokeWidth={1.6} /></Dialog.Close>
          </div>

          {items.length === 0 ? (
            <div className="drawer-empty">
              <ShoppingBag size={36} strokeWidth={1.2} aria-hidden="true" />
              <p>{zh ? '购物袋还是空的。' : 'Your bag is empty.'}</p>
              <Link href="/best-sellers" className="btn-primary" onClick={close}>{zh ? '看看热销商品' : 'Shop best sellers'}</Link>
              {!user && (
                <Link href="/auth?tab=login" className="text-link" onClick={close}>{zh ? '登录后查看已保存的购物袋' : 'Log in to see a saved bag'}</Link>
              )}
            </div>
          ) : error ? (
            <div className="drawer-empty">
              <p>{zh ? '购物袋没有加载出来，商品都还在。' : 'We couldn’t load your bag. Nothing has been removed.'}</p>
              <button type="button" className="btn-secondary" onClick={retry}>{zh ? '重试' : 'Try again'}</button>
            </div>
          ) : (
            <>
              <div className="drawer-body">
                {!loading && <FreeShipBar subtotal={subtotal} />}
                <ul className="drawer-lines">
                  {loading && lines.length === 0
                    ? items.map((i) => <li key={`${i.productId}:${i.variantIndex ?? ''}`} className="drawer-line drawer-line--loading"><span className="skeleton-image" /><span className="skeleton-line" /></li>)
                    : lines.map((l) => (
                      <li key={l.key} className="drawer-line">
                        <Link href={`/products/${l.slug}`} className="drawer-line-img" onClick={close}>
                          <Image src={l.image} alt="" fill sizes="88px" />
                        </Link>
                        <div className="drawer-line-info">
                          <Link href={`/products/${l.slug}`} className="drawer-line-name" onClick={close}>{cardName(l.name)}</Link>
                          {l.variantName && <span className="drawer-line-variant">{l.variantName}</span>}
                          {l.outOfStock && <span className="drawer-line-out">{zh ? '缺货' : 'Out of stock'}</span>}
                          <div className="drawer-line-row">
                            <div className="qty">
                              <button type="button" onClick={() => updateQuantity(l.id, l.quantity - 1, l.variantIndex)} disabled={l.quantity <= 1} aria-label={zh ? '减少数量' : 'Decrease quantity'}>−</button>
                              <span aria-live="polite">{l.quantity}</span>
                              <button type="button" onClick={() => updateQuantity(l.id, l.quantity + 1, l.variantIndex)} aria-label={zh ? '增加数量' : 'Increase quantity'}>+</button>
                            </div>
                            <button type="button" className="drawer-line-remove" onClick={() => removeItem(l.id, l.variantIndex)}>{zh ? '移除' : 'Remove'}</button>
                          </div>
                        </div>
                        <span className="drawer-line-price">${(l.unitPrice * l.quantity).toFixed(2)}</span>
                      </li>
                    ))}
                </ul>

                {suggestions.length > 0 && lines.length > 0 && (
                  <div className="drawer-pairs">
                    <h3>{zh ? '一起带上' : 'You might add'}</h3>
                    {suggestions.map((p) => (
                      <Link key={p.id} href={`/products/${p.slug}`} className="drawer-pair" onClick={close}>
                        <span className="drawer-line-img"><Image src={p.image} alt="" fill sizes="64px" /></span>
                        <span className="drawer-pair-name">{cardName(p.name)}</span>
                        <span>${p.price.toFixed(2)}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <div className="drawer-foot">
                <div className="drawer-total"><span>{zh ? '小计' : 'Subtotal'}</span><strong>${subtotal.toFixed(2)}</strong></div>
                <p>{zh ? '税费和运费在结账时计算。' : 'Tax and shipping are calculated at checkout.'}</p>
                <button type="button" className="btn-primary" onClick={checkout} disabled={loading || buyable.length === 0}>{zh ? '去结账' : 'Check out'}</button>
                <Link href="/cart" className="btn-secondary" onClick={close}>{zh ? '查看购物袋' : 'View bag'}</Link>
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
