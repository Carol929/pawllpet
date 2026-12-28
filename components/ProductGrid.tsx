'use client'

import { useState, useCallback, memo } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Heart, Plus } from 'lucide-react'
import { Product } from '@/lib/product-types'
import { cardDetail, cardName, tidyDashes } from '@/lib/product-names'
import { useLocale } from '@/lib/i18n'
import { useCart } from '@/lib/cart-context'
import { useAuth } from '@/lib/auth-context'
import { useWishlist } from '@/lib/wishlist-context'
import { useReveal } from '@/lib/use-reveal'

const QuickView = dynamic(() => import('@/components/QuickView').then((m) => m.QuickView), { ssr: false })

const usd = (n: number) => `$${n.toFixed(2)}`

const ProductCard = memo(function ProductCard({ product, index = 0, onQuickView }: { product: Product; index?: number; onQuickView: (p: Product) => void }) {
  const { locale } = useLocale()
  const { addItem } = useCart()
  const { user } = useAuth()
  const { toggle, isWished } = useWishlist()
  const router = useRouter()
  const { ref, visible } = useReveal<HTMLElement>()
  const zh = locale === 'zh'

  const href = `/products/${product.slug}`
  const inStock = product.stock === undefined || product.stock > 0
  const lowStock = typeof product.stock === 'number' && product.stock > 0 && product.stock <= 5
  const onSale = !!product.compareAtPrice && product.compareAtPrice > product.price
  const hasOptions = !!product.variants && product.variants.length > 0
  const prices = hasOptions ? product.variants!.map((v) => v.price) : [product.price]
  const priceVaries = Math.max(...prices) > Math.min(...prices)
  const wished = isWished(product.id)
  const second = product.images?.[1]
  const detail = product.subtitle ? tidyDashes(product.subtitle) : cardDetail(product.name)

  const signIn = () => router.push(`/auth?tab=login&redirect=${encodeURIComponent(href)}`)

  function handleAdd() {
    if (hasOptions) { onQuickView(product); return }
    if (!user) { signIn(); return }
    addItem(product.id)
  }

  function handleWish() {
    if (!user) { signIn(); return }
    toggle(product.id)
    toast(wished ? (zh ? '已从心愿单移除' : 'Removed from your wishlist') : (zh ? '已加入心愿单' : 'Saved to your wishlist'))
  }

  // One label at most; three stacked badges hide the product.
  const badge = !inStock ? (zh ? '缺货' : 'Sold out')
    : onSale ? (zh ? '优惠' : 'Sale')
    : product.isNew ? (zh ? '新品' : 'New')
    : null
  const addLabel = hasOptions ? (zh ? '选择规格' : 'Choose options') : (zh ? '加入购物袋' : 'Add to bag')

  return (
    <article
      ref={ref}
      className={`card reveal ${visible ? 'reveal--visible' : ''}`}
      style={{ transitionDelay: `${(index % 4) * 60}ms` }}
    >
      <div className={`card-media ${second ? 'card-media--swap' : ''}`}>
        {/* The name below is the accessible link; this one is for the mouse. */}
        <Link href={href} className="card-photo" tabIndex={-1} aria-hidden="true">
          <Image src={product.image} alt="" fill sizes="(max-width: 700px) 50vw, (max-width: 1100px) 33vw, 25vw" />
          {second && <Image src={second} alt="" fill sizes="(max-width: 700px) 50vw, (max-width: 1100px) 33vw, 25vw" className="card-photo-alt" />}
        </Link>
        {badge && <span className={`card-badge ${onSale && inStock ? 'card-badge--sale' : ''}`}>{badge}</span>}
        <button
          type="button"
          className="card-wish"
          onClick={handleWish}
          aria-pressed={wished}
          aria-label={wished ? (zh ? '从心愿单移除' : `Remove ${product.name} from wishlist`) : (zh ? '加入心愿单' : `Save ${product.name} to wishlist`)}
        >
          <Heart size={19} strokeWidth={1.6} fill={wished ? 'currentColor' : 'none'} />
        </button>
        <div className="card-actions">
          {inStock && (
            <button type="button" className="card-add" onClick={handleAdd} aria-label={`${addLabel}: ${product.name}`}>
              <Plus size={18} strokeWidth={1.8} className="card-add-icon" aria-hidden="true" />
              <span>{addLabel}</span>
            </button>
          )}
          {!hasOptions && (
            <button type="button" className="card-quick" onClick={() => onQuickView(product)} aria-label={`${zh ? '快速查看' : 'Quick view'}: ${product.name}`}>
              {zh ? '快速查看' : 'Quick view'}
            </button>
          )}
        </div>
      </div>

      <div className="card-body">
        <h3 className="card-name"><Link href={href} title={product.name}>{cardName(product.name)}</Link></h3>
        {detail && <p className="card-detail">{detail}</p>}
        <p className="card-price">
          <span className={onSale ? 'price--sale' : ''}>{priceVaries && (zh ? '' : 'From ')}{usd(product.price)}{priceVaries && zh && ' 起'}</span>
          {onSale && <s>{usd(product.compareAtPrice as number)}</s>}
          {product.rating > 0 && <span className="card-rating" aria-label={`Rated ${product.rating.toFixed(1)} out of 5`}>★ {product.rating.toFixed(1)}</span>}
        </p>
        {lowStock && <p className="card-low">{zh ? `仅剩 ${product.stock} 件` : `Only ${product.stock} left`}</p>}
      </div>
    </article>
  )
})

export function ProductGrid({ items }: { items: Product[] }) {
  const { t } = useLocale()
  const [quickView, setQuickView] = useState<Product | null>(null)
  const openQuickView = useCallback((p: Product) => setQuickView(p), [])
  const closeQuickView = useCallback(() => setQuickView(null), [])

  if (items.length === 0) {
    return <p className="page-empty">{t('home', 'noProductsFound')}</p>
  }
  return (
    <>
      <div className="products-grid">
        {items.map((product, i) => (
          <ProductCard key={product.id} product={product} index={i} onQuickView={openQuickView} />
        ))}
      </div>
      {quickView && <QuickView product={quickView} onClose={closeQuickView} />}
    </>
  )
}
