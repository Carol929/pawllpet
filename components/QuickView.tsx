'use client'

import { useEffect, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { X } from 'lucide-react'
import { Product } from '@/lib/product-types'
import { cardDetail, cardName, tidyDashes } from '@/lib/product-names'
import { useVariantChoice } from '@/lib/use-variant-choice'
import { useCart } from '@/lib/cart-context'
import { useAuth } from '@/lib/auth-context'
import { useLocale } from '@/lib/i18n'
import { VariantPicker, choosePrompt } from '@/components/VariantPicker'

/**
 * Pick a variant and add to the bag without leaving the grid. Lists only carry
 * the first two photos, so the rest are fetched on open; the server still
 * re-validates price, variant and stock at checkout.
 */
export function QuickView({ product: listed, onClose }: { product: Product; onClose: () => void }) {
  const { addItem } = useCart()
  const { user } = useAuth()
  const { locale } = useLocale()
  const router = useRouter()
  const zh = locale === 'zh'
  const [images, setImages] = useState(listed.images?.length ? listed.images : [listed.image])
  const [quantity, setQuantity] = useState(1)

  useEffect(() => {
    let stale = false
    fetch(`/api/products/${listed.slug}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((full: Product | null) => { if (!stale && full?.images?.length) setImages(full.images) })
      .catch(() => {})
    return () => { stale = true }
  }, [listed.slug])

  const product = { ...listed, images }
  const choice = useVariantChoice(listed)
  const { variant, shownVariant, missing } = choice
  const price = shownVariant?.price ?? listed.price
  const regularPrice = shownVariant?.compareAtPrice ?? listed.compareAtPrice
  const onSale = !!regularPrice && regularPrice > price
  const stock = variant ? variant.stock : listed.stock ?? shownVariant?.stock ?? 0
  const soldOut = stock <= 0
  const detail = listed.subtitle ? tidyDashes(listed.subtitle) : cardDetail(listed.name)
  const href = `/products/${listed.slug}`
  const photo = images[shownVariant?.imageIndex ?? 0] ?? images[0]

  function handleAdd() {
    if (missing) return
    if (!user) { router.push(`/auth?tab=login&redirect=${encodeURIComponent(href)}`); return }
    addItem(listed.id, quantity, variant && choice.index !== null ? { index: choice.index, name: variant.name, price: variant.price } : undefined)
    onClose() // the bag drawer opens in its place
  }

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="modal quick-view" aria-describedby={undefined}>
          <Dialog.Close className="icon-btn quick-view-close" aria-label={zh ? '关闭' : 'Close'}><X size={20} strokeWidth={1.6} /></Dialog.Close>
          <div className="quick-view-photo">
            <Image src={photo} alt={listed.name} fill sizes="(max-width: 760px) 100vw, 440px" />
          </div>
          <div className="quick-view-info">
            <Dialog.Title className="quick-view-title">{cardName(listed.name)}</Dialog.Title>
            {detail && <p className="card-detail">{detail}</p>}
            <p className="pdp-price">
              <span className={onSale ? 'price--sale' : ''}>${price.toFixed(2)}</span>
              {onSale && <s>${regularPrice.toFixed(2)}</s>}
            </p>
            <VariantPicker product={product} choice={{ ...choice, pick: (level, value) => { choice.pick(level, value); setQuantity(1) } }} zh={zh} />
            <div className="pdp-buy">
              <div className="qty qty--lg" role="group" aria-label={zh ? '数量' : 'Quantity'}>
                <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))} disabled={quantity <= 1} aria-label={zh ? '减少数量' : 'Decrease quantity'}>−</button>
                <span aria-live="polite">{quantity}</span>
                <button type="button" onClick={() => setQuantity((q) => q + 1)} disabled={quantity >= stock} aria-label={zh ? '增加数量' : 'Increase quantity'}>+</button>
              </div>
              <button type="button" className="btn-primary pdp-add" onClick={handleAdd} disabled={soldOut || !!missing}>
                {soldOut ? (zh ? '缺货' : 'Sold out') : missing ? choosePrompt(missing, zh) : `${zh ? '加入购物袋' : 'Add to bag'} — $${(price * quantity).toFixed(2)}`}
              </button>
            </div>
            <Link href={href} className="text-link" onClick={onClose}>{zh ? '查看完整详情' : 'See full details'}</Link>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
