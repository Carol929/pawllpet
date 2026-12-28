'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { useAuth } from '@/lib/auth-context'
import { useWishlist } from '@/lib/wishlist-context'
import { useLocale } from '@/lib/i18n'
import { useProducts } from '@/lib/use-products'
import { ProductGrid } from '@/components/ProductGrid'
import { ProductGridSkeleton } from '@/components/ProductGridSkeleton'

export default function WishlistPage() {
  const { user, loading: authLoading } = useAuth()
  const { wishlistIds, loaded } = useWishlist()
  const { locale } = useLocale()
  const zh = locale === 'zh'

  // The full product, not /api/wishlist's short version: the cards need options
  // and stock, or a product with sizes would go into the bag without a size.
  const ids = useMemo(() => Array.from(wishlistIds), [wishlistIds])
  const params = useMemo(() => ({ ids: ids.slice().sort().join(',') }), [ids])
  const { products, loading } = useProducts(params, undefined, loaded && ids.length > 0)
  const shown = useMemo(() => {
    const byId = new Map(products.map((p) => [p.id, p]))
    return ids.flatMap((id) => byId.get(id) ?? [])
  }, [ids, products])

  if (!authLoading && !user) {
    return (
      <main className="container closing">
        <h1>{zh ? '你的心愿单' : 'Your wishlist'}</h1>
        <p>{zh ? '登录后就能收藏喜欢的商品，下次再看。' : 'Log in to save the things you like and come back to them later.'}</p>
        <Link href="/auth?tab=login&redirect=%2Fwishlist" className="btn-primary">{zh ? '登录' : 'Log in'}</Link>
      </main>
    )
  }

  if (loaded && ids.length === 0) {
    return (
      <main className="container closing">
        <h1>{zh ? '心愿单还是空的' : 'Nothing saved yet'}</h1>
        <p>{zh ? '看到喜欢的商品，点一下爱心就会收藏在这里。' : 'Tap the heart on anything you like and it will be kept here.'}</p>
        <Link href="/shop" className="btn-primary">{zh ? '去逛逛' : 'Browse the shop'}</Link>
      </main>
    )
  }

  return (
    <main className="container listing">
      <div className="page-head">
        <h1 className="page-title">{zh ? '你的心愿单' : 'Your wishlist'}</h1>
      </div>
      <div className="listing-results">
        {!loaded || (loading && shown.length === 0) ? <ProductGridSkeleton count={4} /> : <ProductGrid items={shown} />}
      </div>
    </main>
  )
}
