'use client'

import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Heart, HeartHandshake, Package, PawPrint, RefreshCw, Share2, Star, Truck } from 'lucide-react'
import { useCart } from '@/lib/cart-context'
import { useAuth } from '@/lib/auth-context'
import { useLocale } from '@/lib/i18n'
import { Product } from '@/lib/product-types'
import { cardDetail, cardName, tidyDashes } from '@/lib/product-names'
import { parseDescription } from '@/lib/product-description'
import { sizeLetter } from '@/lib/variant-options'
import { useVariantChoice } from '@/lib/use-variant-choice'
import { relatedProducts } from '@/lib/related'
import { useProducts } from '@/lib/use-products'
import { ProductGrid } from '@/components/ProductGrid'
import { ProductGallery } from '@/components/ProductGallery'
import { VariantPicker, choosePrompt } from '@/components/VariantPicker'
import { SizeGuide } from '@/components/SizeGuide'
import { Accordion } from '@/components/Accordion'
import { RecentlyViewed } from '@/components/RecentlyViewed'
import { useWishlist } from '@/lib/wishlist-context'
import { recordView } from '@/lib/recently-viewed'
import { REVIEW_BODY_MAX, REVIEW_TITLE_MAX, shownRating } from '@/lib/reviews'
import { FREE_STANDARD_THRESHOLD, isFreeShippingSlug } from '@/lib/shipping-rates'

type Panel = 'description' | 'details' | 'shipping' | 'reviews'

const usd = (n: number) => `$${n.toFixed(2)}`
/** Below this many left, say so. The exact number is nobody's business before that. */
const LOW_STOCK = 5
/** Enough to rank "goes well with" across the whole catalogue. */
const CATALOGUE = { pageSize: '60' }

export function ProductDetailClient({ product }: { product: Product }) {
  const item = product
  const slug = product.slug
  const { addItem } = useCart()
  const { user } = useAuth()
  const { locale } = useLocale()
  const zh = locale === 'zh'
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const [quantity, setQuantity] = useState(1)
  const [openPanels, setOpenPanels] = useState<Panel[]>(['description'])
  const [showSticky, setShowSticky] = useState(false)
  const [readMore, setReadMore] = useState(false)
  const buyRow = useRef<HTMLDivElement>(null)
  const pickerRef = useRef<HTMLDivElement>(null)
  const reviewsRef = useRef<HTMLDivElement>(null)
  const { toggle, isWished } = useWishlist()

  const images = item.images?.length ? item.images : [item.image]
  const choice = useVariantChoice(item)
  const [photo, setPhoto] = useState(() => choice.shownVariant?.imageIndex ?? 0)
  const description = useMemo(() => parseDescription(item.description), [item.description])

  const longDescription = item.description.length > 900

  const togglePanel = (panel: Panel) =>
    setOpenPanels((open) => (open.includes(panel) ? open.filter((p) => p !== panel) : [...open, panel]))

  // Reveal auth-dependent UI only after mount so the server HTML (which has no
  // auth context → user is null) matches the first client render, avoiding a
  // hydration mismatch now that this page is server-rendered.
  useEffect(() => setMounted(true), [])

  // The phone buy bar appears while the real button is off screen.
  useEffect(() => {
    if (!buyRow.current || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => setShowSticky(!entry.isIntersecting && entry.boundingClientRect.top < 0))
    observer.observe(buyRow.current)
    return () => observer.disconnect()
  }, [])

  // Reviews — the API only returns ones written by customers who bought this
  // product, and only those customers get the form (lib/reviews.ts).
  interface ReviewData { id: string; rating: number; title?: string; body?: string; createdAt: string; user: { name: string; avatar?: string } }
  const [reviews, setReviews] = useState<ReviewData[]>([])
  const [reviewsLoaded, setReviewsLoaded] = useState(false)
  const [canReview, setCanReview] = useState(false)
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', body: '' })
  const [submittingReview, setSubmittingReview] = useState(false)
  const [reviewError, setReviewError] = useState('')

  // Pet match
  const [petNames, setPetNames] = useState<string[]>([])
  const [petMatch, setPetMatch] = useState(false)
  useEffect(() => {
    if (!user) return
    fetch('/api/pets').then(r => r.json()).then((pets: { name: string; type: string }[]) => {
      if (pets.length > 0) {
        const matching = pets.filter(p => item.petType === 'Both' || p.type === item.petType)
        if (matching.length > 0) { setPetMatch(true); setPetNames(matching.map(p => p.name)) }
      }
    }).catch(() => {})
  }, [user, item.petType])

  const { products: catalogue } = useProducts(CATALOGUE)
  const related = useMemo(() => relatedProducts(item, catalogue), [item, catalogue])

  // The review list from the API, or null when it could not be read.
  const fetchReviews = useCallback(
    (): Promise<ReviewData[] | null> =>
      fetch(`/api/products/${slug}/reviews`)
        .then(r => r.json())
        .then((data: unknown) => (Array.isArray(data) ? (data as ReviewData[]) : null))
        .catch(() => null),
    [slug],
  )
  const showReviews = useCallback((list: ReviewData[] | null) => {
    if (!list) return // leave the page as it was rendered
    setReviews(list)
    setReviewsLoaded(true)
  }, [])

  // Record the view + load reviews (client-only side effects).
  useEffect(() => {
    recordView(product.id)
    fetchReviews().then(showReviews)
  }, [fetchReviews, showReviews, product.id])

  // Only a signed-in customer who bought this product may review it. (The
  // server enforces this on submit; here it only decides what to show.)
  useEffect(() => {
    if (!user) return
    let cancelled = false
    fetch(`/api/products/${slug}/reviews/eligibility`)
      .then(r => r.json())
      .then((data: { canReview?: boolean }) => { if (!cancelled) setCanReview(data?.canReview === true) })
      .catch(() => { if (!cancelled) setCanReview(false) })
    return () => { cancelled = true }
  }, [user, slug])
  const showReviewForm = mounted && !!user && canReview

  async function submitReview() {
    setSubmittingReview(true)
    setReviewError('')
    try {
      const res = await fetch(`/api/products/${slug}/reviews`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reviewForm),
      })
      if (res.ok) {
        showReviews(await fetchReviews())
        setReviewForm({ rating: 5, title: '', body: '' })
      } else {
        const data: { error?: string } = await res.json().catch(() => ({}))
        setReviewError(data.error || (locale === 'zh' ? '评价未能提交，请稍后再试。' : 'We could not save your review. Please try again.'))
      }
    } catch {
      setReviewError(locale === 'zh' ? '评价未能提交，请稍后再试。' : 'We could not save your review. Please try again.')
    }
    setSubmittingReview(false)
  }

  // Stars and average only when buyers have reviewed this product; nothing
  // otherwise (never "0.0" or a row of empty stars).
  const rating = shownRating(item.rating, reviewsLoaded ? reviews.map(r => r.rating) : null)
  const reviewCountLabel = (count: number) => `${count} ${locale === 'zh' ? '条评价' : count === 1 ? 'review' : 'reviews'}`

  const { variant, shownVariant, missing } = choice
  const price = shownVariant?.price ?? item.price
  const total = price * quantity
  const regularPrice = shownVariant?.compareAtPrice ?? item.compareAtPrice
  const onSale = !!regularPrice && regularPrice > price
  // Beds/caves ship free at any order value (matches the TikTok-shop promo);
  // everything else earns free shipping at the order threshold.
  const alwaysFreeShipping = isFreeShippingSlug(item.slug)
  const freeShipping = alwaysFreeShipping || total >= FREE_STANDARD_THRESHOLD

  // The product-level number is the variants added up, except for sets, whose
  // variants share components (lib/bundles.ts) — so prefer it until one is picked.
  const stock = variant ? variant.stock : item.stock ?? shownVariant?.stock ?? 0
  const soldOut = stock <= 0
  const lowStock = !soldOut && !missing && stock <= LOW_STOCK

  // Only the sizes that are sold; the chart in the description may list more.
  const soldSizes = new Set((item.variants ?? []).map((v) => sizeLetter(v.name)).filter(Boolean))
  const matchingSizes = description.sizes.filter((r) => soldSizes.has(r.size))
  const sizeRows = matchingSizes.length > 0 ? matchingSizes : description.sizes

  const signIn = () => router.push(`/auth?tab=login&redirect=${encodeURIComponent(`/products/${slug}`)}`)

  function handlePick(level: number, value: string) {
    choice.pick(level, value)
    setQuantity(1)
    const match = (item.variants ?? []).find((_, i) => choice.options.parts[i][level] === value && (level === 0 || choice.options.parts[i][0] === choice.values[0]))
    if (match?.imageIndex != null && images[match.imageIndex]) setPhoto(match.imageIndex)
  }

  function handleAdd() {
    if (missing) {
      pickerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      toast(choosePrompt(missing, zh), { id: 'choose', duration: 2500 })
      return
    }
    if (!user) { signIn(); return }
    addItem(item.id, quantity, variant && choice.index !== null ? { index: choice.index, name: variant.name, price: variant.price } : undefined)
  }

  function handleWish() {
    if (!user) { signIn(); return }
    toggle(item.id)
  }

  async function handleShare() {
    if (navigator.share) {
      // Closing the share sheet rejects; that is not an error.
      await navigator.share({ title: item.name, url: window.location.href }).catch(() => {})
      return
    }
    await navigator.clipboard.writeText(window.location.href)
    toast(zh ? '链接已复制' : 'Link copied')
  }

  function openReviews() {
    setOpenPanels((open) => (open.includes('reviews') ? open : [...open, 'reviews']))
    reviewsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const wished = mounted && isWished(item.id)
  const buyLabel = soldOut ? (zh ? '缺货' : 'Sold out')
    : missing ? choosePrompt(missing, zh)
    : `${zh ? '加入购物袋' : 'Add to bag'} — ${usd(total)}`
  const petLabel = item.petType === 'Both' ? (zh ? '狗狗和猫咪' : 'Dogs and cats') : item.petType === 'Dog' ? (zh ? '狗狗' : 'Dogs') : (zh ? '猫咪' : 'Cats')
  const petHref = item.petType === 'Both' ? '/shop' : `/shop?pet=${item.petType.toLowerCase()}`
  const categoryLabel = item.category.replace(/-/g, ' ')
  const lead = description.lead
  const subtitle = [cardDetail(item.name), item.subtitle && tidyDashes(item.subtitle)].filter(Boolean).join('. ')
  const specs: [string, string][] = [
    ...(item.material ? [[zh ? '材质' : 'Material', item.material.replace(/\s*,\s*/g, ', ')] as [string, string]] : []),
    ...(description.specs.some(([key]) => key === 'Suitable For') ? [] : [[zh ? '适用' : 'Suitable For', petLabel] as [string, string]]),
    ...description.specs,
    ...(item.brand ? [[zh ? '品牌' : 'Brand', item.brand] as [string, string]] : []),
  ]

  return (
    <main className="pdp">
      <div className="container">
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <Link href="/">{zh ? '首页' : 'Home'}</Link>
          <Link href={petHref}>{item.petType === 'Both' ? (zh ? '全部商品' : 'Shop all') : petLabel}</Link>
          <Link href={`/shop?category=${encodeURIComponent(item.category)}`} className="breadcrumb-cap">{categoryLabel}</Link>
          <span aria-current="page">{cardName(item.name)}</span>
        </nav>

        <div className="pdp-layout">
          <ProductGallery images={images} name={item.name} index={Math.min(photo, images.length - 1)} onIndex={setPhoto} zh={zh} />

          <div className="pdp-info">
            <div className="pdp-head">
              <h1 className="pdp-title">
                {cardName(item.name)}
                {cardDetail(item.name) && <span className="sr-only">, {cardDetail(item.name)}</span>}
              </h1>
              <button type="button" className="icon-btn" onClick={handleShare} aria-label={zh ? '分享商品' : 'Share product'}>
                <Share2 size={19} strokeWidth={1.6} />
              </button>
            </div>

            {subtitle && <p className="pdp-subtitle">{subtitle}</p>}

            {rating && (
              <button
                type="button"
                className="pdp-rating-row"
                onClick={openReviews}
                aria-label={`Rated ${rating.average.toFixed(1)} out of 5${rating.count !== null ? `, ${rating.count} ${rating.count === 1 ? 'review' : 'reviews'}` : ''} — read reviews`}
              >
                <span className="pdp-rating-stars" aria-hidden="true">
                  {[1, 2, 3, 4, 5].map(n => (
                    <Star key={n} size={15} strokeWidth={1.5} fill={n <= Math.round(rating.average) ? 'currentColor' : 'none'} />
                  ))}
                </span>
                <span className="pdp-rating-text">
                  {rating.average.toFixed(1)}{rating.count !== null ? ` · ${reviewCountLabel(rating.count)}` : ''}
                </span>
              </button>
            )}

            <p className="pdp-price">
              <span className={onSale ? 'price--sale' : ''}>{usd(price)}</span>
              {onSale && <s>{usd(regularPrice)}</s>}
            </p>

            {lead && <p className="pdp-lead">{lead}</p>}

            {petMatch && (
              <p className="pdp-pet-match">
                <PawPrint size={16} strokeWidth={1.6} aria-hidden="true" /> {zh ? `适合 ${petNames.join('、')}` : `Suits ${petNames.join(' & ')}`}
              </p>
            )}

            <div ref={pickerRef}>
              <VariantPicker product={item} choice={{ ...choice, pick: handlePick }} zh={zh} sizeGuide={<SizeGuide rows={sizeRows} note={description.sizeNote} zh={zh} />} />
            </div>

            <div className="pdp-buy" ref={buyRow}>
              <div className="qty qty--lg" role="group" aria-label={zh ? '数量' : 'Quantity'}>
                <button type="button" onClick={() => setQuantity(q => Math.max(1, q - 1))} disabled={quantity <= 1} aria-label={zh ? '减少数量' : 'Decrease quantity'}>−</button>
                <span aria-live="polite">{quantity}</span>
                <button type="button" onClick={() => setQuantity(q => q + 1)} disabled={quantity >= stock} aria-label={zh ? '增加数量' : 'Increase quantity'}>+</button>
              </div>
              <button type="button" className="btn-primary pdp-add" onClick={handleAdd} disabled={soldOut}>{buyLabel}</button>
              <button type="button" className="pdp-wish" onClick={handleWish} aria-pressed={wished} aria-label={wished ? (zh ? '从心愿单移除' : 'Remove from wishlist') : (zh ? '加入心愿单' : 'Add to wishlist')}>
                <Heart size={21} strokeWidth={1.6} fill={wished ? 'currentColor' : 'none'} />
              </button>
            </div>
            {lowStock && <p className="pdp-low">{zh ? `仅剩 ${stock} 件` : `Only ${stock} left`}</p>}

            <ul className="pdp-facts">
              <li>
                <Truck size={19} strokeWidth={1.5} aria-hidden="true" />
                {alwaysFreeShipping ? (zh ? '这件商品免标准运费' : 'Free standard shipping on this item')
                  : freeShipping ? (zh ? '已满足免运费条件' : 'Ships free')
                  : (zh ? `满 $${FREE_STANDARD_THRESHOLD} 免运费` : `Free shipping on orders over $${FREE_STANDARD_THRESHOLD}`)}
              </li>
              <li><Package size={19} strokeWidth={1.5} aria-hidden="true" /> {zh ? '通常 2–7 个工作日送达' : 'Usually arrives in 2–7 business days'}</li>
              <li><RefreshCw size={19} strokeWidth={1.5} aria-hidden="true" /> {zh ? '30 天内可换货' : '30-day exchanges'}</li>
              <li><HeartHandshake size={19} strokeWidth={1.5} aria-hidden="true" /> <Link href="/giving">{zh ? '订单金额的 1% 承诺捐给动物救助' : '1% pledged to animal rescues'}</Link></li>
            </ul>

            <div className="accordions">
              <Accordion title={zh ? '商品描述' : 'Description'} open={openPanels.includes('description')} onToggle={() => togglePanel('description')}>
                <div className={`pdp-description ${longDescription && !readMore ? 'pdp-description--short' : ''}`}>
                  {description.intro.map((text, i) => <p key={i}>{text}</p>)}
                  {description.sections.map((section, i) => (
                    <section key={i} className={section.major ? 'pdp-description-major' : undefined}>
                      {section.heading && <h3>{section.heading}</h3>}
                      {section.text.map((text, t) => <p key={t}>{text}</p>)}
                      {section.features.length > 0 && (
                        <ul>
                          {section.features.map((f, n) => <li key={n}>{f.body ? <><b>{f.title}.</b> {f.body}</> : f.title}</li>)}
                        </ul>
                      )}
                    </section>
                  ))}
                </div>
                {longDescription && (
                  <button type="button" className="pdp-more" onClick={() => setReadMore(!readMore)} aria-expanded={readMore}>
                    {readMore ? (zh ? '收起' : 'Show less') : (zh ? '展开全部' : 'Read more')}
                  </button>
                )}
              </Accordion>

              <Accordion title={zh ? '材质和规格' : 'Materials & details'} open={openPanels.includes('details')} onToggle={() => togglePanel('details')}>
                <dl className="pdp-specs">
                  {specs.map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}
                </dl>
              </Accordion>

              <Accordion title={zh ? '配送和换货' : 'Shipping & exchanges'} open={openPanels.includes('shipping')} onToggle={() => togglePanel('shipping')}>
                <p>{alwaysFreeShipping
                  ? (zh ? '这件商品无论订单金额都免标准运费。' : 'Standard shipping on this item is free at any order value.')
                  : (zh ? `订单满 $${FREE_STANDARD_THRESHOLD} 免标准运费。` : `Standard shipping is free on orders over $${FREE_STANDARD_THRESHOLD}.`)}{' '}
                  {zh ? '通常 2–7 个工作日送达，结算时会显示各承运商的预计时效。' : 'Orders usually arrive in 2–7 business days; checkout shows an estimate for each carrier.'}</p>
                <p>{zh ? '30 天内可换货；损坏或有质量问题可退款。' : 'You have 30 days to exchange an item, and we refund anything damaged or defective.'}</p>
                <p>{zh ? '请选对尺码，在看护下使用，有磨损及时更换。' : 'Choose the right size, supervise play, and replace items that show wear.'}</p>
                <p className="pdp-panel-links"><Link href="/shipping-policy">{zh ? '配送政策' : 'Shipping policy'}</Link> <Link href="/returns-policy">{zh ? '退换政策' : 'Returns and exchanges'}</Link></p>
              </Accordion>

              <div ref={reviewsRef} className="pdp-reviews-anchor">
                <Accordion title={`${zh ? '评价' : 'Reviews'} (${reviews.length})`} open={openPanels.includes('reviews')} onToggle={() => togglePanel('reviews')}>
                  <div className="pdp-reviews">
                    {/* Review Summary — only when buyers have reviewed this product */}
                    {rating && (
                      <div className="pdp-review-summary">
                        <div className="pdp-review-avg">
                          <Star size={20} fill="currentColor" strokeWidth={1.5} />
                          <span>{rating.average.toFixed(1)}</span>
                        </div>
                        {rating.count !== null && <span className="pdp-review-count">{reviewCountLabel(rating.count)}</span>}
                      </div>
                    )}

                    {/* Write Review Form — customers who bought this product; everyone else is told why there is none */}
                    {showReviewForm ? (
                      <div className="pdp-review-form">
                        <h3>{zh ? '写评价' : 'Write a Review'}</h3>
                        <div className="pdp-review-stars">
                          {[1,2,3,4,5].map(n => (
                            <button key={n} type="button" className="pdp-star-btn" onClick={() => setReviewForm(f => ({ ...f, rating: n }))} aria-label={`${n} out of 5`} aria-pressed={n === reviewForm.rating}>
                              <Star size={20} fill={n <= reviewForm.rating ? 'currentColor' : 'none'} strokeWidth={1.5} />
                            </button>
                          ))}
                        </div>
                        <input placeholder={zh ? '标题（可选）' : 'Title (optional)'} aria-label={zh ? '评价标题' : 'Review title'} value={reviewForm.title} onChange={e => setReviewForm(f => ({ ...f, title: e.target.value }))} maxLength={REVIEW_TITLE_MAX} />
                        <textarea placeholder={zh ? '分享你的体验...' : 'Share your experience...'} aria-label={zh ? '评价内容' : 'Review'} value={reviewForm.body} onChange={e => setReviewForm(f => ({ ...f, body: e.target.value }))} rows={3} maxLength={REVIEW_BODY_MAX} />
                        {reviewError && <p className="pdp-review-error" role="alert">{reviewError}</p>}
                        <button className="btn-primary btn-sm" disabled={submittingReview} onClick={submitReview}>
                          {submittingReview ? '...' : zh ? '提交评价' : 'Submit Review'}
                        </button>
                      </div>
                    ) : (
                      <p className="pdp-review-note">
                        {zh ? '评价来自购买过这件商品的顾客。' : 'Reviews come from customers who bought this item.'}
                      </p>
                    )}

                    {/* Review List */}
                    {reviews.length > 0 ? (
                      <div className="pdp-review-list">
                        {reviews.map(r => (
                          <div key={r.id} className="pdp-review-item">
                            <div className="pdp-review-item-header">
                              <div className="pdp-review-item-stars">
                                {[1,2,3,4,5].map(n => <Star key={n} size={14} fill={n <= r.rating ? 'currentColor' : 'none'} strokeWidth={1.5} />)}
                              </div>
                              <span className="pdp-review-item-date">{new Date(r.createdAt).toLocaleDateString()}</span>
                            </div>
                            {r.title && <strong className="pdp-review-item-title">{r.title}</strong>}
                            {r.body && <p className="pdp-review-item-body">{r.body}</p>}
                            <span className="pdp-review-item-author">{r.user.name}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="pdp-review-empty">{zh ? '暂无评价。' : 'No reviews yet.'}</p>
                    )}
                  </div>
                </Accordion>
              </div>
            </div>
          </div>
        </div>

        {related.length > 0 && (
          <section className="pdp-related">
            <h2>{zh ? '适合一起带走' : 'Goes well with'}</h2>
            <ProductGrid items={related} />
          </section>
        )}

        <RecentlyViewed excludeId={item.id} inPage />
      </div>

      {/* Phone buy bar — same handler as the main button */}
      <div className={`buy-bar ${showSticky ? 'buy-bar--show' : ''}`} inert={!showSticky}>
        <span className="buy-bar-photo"><Image src={images[Math.min(photo, images.length - 1)]} alt="" fill sizes="48px" /></span>
        <span className="buy-bar-text">
          <span className="buy-bar-name">{cardName(item.name)}</span>
          <span>{variant ? variant.name : usd(price)}</span>
        </span>
        <button type="button" className="btn-primary" onClick={handleAdd} disabled={soldOut}>{soldOut || missing ? buyLabel : (zh ? '加入购物袋' : 'Add to bag')}</button>
      </div>
    </main>
  )
}
