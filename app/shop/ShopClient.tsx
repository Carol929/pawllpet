'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { PageBanner } from '@/components/PageBanner'
import { ProductGrid } from '@/components/ProductGrid'
import { ProductGridSkeleton } from '@/components/ProductGridSkeleton'
import { useProducts, type InitialProducts } from '@/lib/use-products'
import { useLocale } from '@/lib/i18n'
import { Product } from '@/lib/product-types'
import { listingPhotos } from '@/lib/collection-photos'
import {
  SHOP_CATEGORY_SECTIONS,
  SHOP_PAGE_SIZE,
  SHOP_PRICE_RANGES,
  groupIntoSections,
  isSectionedMode,
  readShopQuery,
  shopListParams,
  shopPetAllParams,
  shopSectionParams,
} from '@/lib/shop-params'
import { ChevronLeft, ChevronRight } from 'lucide-react'

interface Category { id: string; name: string; slug: string }

/**
 * What the server page already loaded for the URL it rendered. The client
 * starts from this (so the first HTML contains the products) and only fetches
 * when the visitor changes a filter, the sort order or the page.
 */
export type ShopInitial = {
  categories: Category[]
  /** Normal mode: the paginated list for the request's filters. */
  list?: InitialProducts
  /** Sectioned mode (/shop?pet=…): one list per category plus everything for that pet. */
  sections?: { pet: string; sort: string; data: Record<string, Product[]>; all: Product[] }
}

const sortOptions = [
  { value: 'newest', en: 'Newest', zh: '最新' },
  { value: 'price_asc', en: 'Price: Low to High', zh: '价格从低到高' },
  { value: 'price_desc', en: 'Price: High to Low', zh: '价格从高到低' },
  { value: 'name', en: 'Name A-Z', zh: '名称 A-Z' },
  { value: 'rating', en: 'Top Rated', zh: '最高评价' },
]

const fetchProducts = (params: Record<string, string>): Promise<Product[]> =>
  fetch(`/api/products?${new URLSearchParams(params).toString()}`)
    .then(r => r.json())
    .then(data => data.products || [])
    .catch(() => [])

export function ShopContent({ initial }: { initial?: ShopInitial }) {
  const searchParams = useSearchParams()
  const { locale } = useLocale()
  const en = locale !== 'zh'

  const [categories, setCategories] = useState<Category[]>(initial?.categories ?? [])

  // Read filters from URL
  const query = useMemo(() => readShopQuery((key) => searchParams.get(key)), [searchParams])
  const { q, pet, cat, sort, minP, maxP, page } = query

  // Sectioned mode: pet is set but no specific category
  const sectionedMode = isSectionedMode(query)

  // Did the server already load the sections for this exact pet + sort?
  const seededSections = initial?.sections && initial.sections.pet === pet && initial.sections.sort === sort
    ? initial.sections
    : undefined

  // For sectioned mode, fetch all products for this pet type
  const [sectionData, setSectionData] = useState<Record<string, Product[]>>(seededSections?.data ?? {})
  const [allPetProducts, setAllPetProducts] = useState<Product[]>(seededSections?.all ?? [])
  const [sectionLoading, setSectionLoading] = useState(sectionedMode && !seededSections)

  // Normal (non-sectioned) mode: the paginated list. Not requested at all in
  // sectioned mode, where the sections below are the content.
  const listParams = useMemo(() => shopListParams(query), [query])
  const { products, total, loading } = useProducts(listParams, initial?.list, !sectionedMode)
  const totalPages = Math.ceil(total / SHOP_PAGE_SIZE)

  const hasInitialCategories = (initial?.categories.length ?? 0) > 0
  useEffect(() => {
    if (hasInitialCategories) return
    fetch('/api/categories').then(r => r.json()).then(setCategories).catch(() => {})
  }, [hasInitialCategories])

  // Sectioned data + all products for this pet type
  useEffect(() => {
    if (!sectionedMode) return
    if (seededSections) {
      setSectionData(seededSections.data)
      setAllPetProducts(seededSections.all)
      setSectionLoading(false)
      return
    }
    let stale = false
    setSectionLoading(true)
    const catFetches = SHOP_CATEGORY_SECTIONS.map(sec =>
      fetchProducts(shopSectionParams(query, sec.slug)).then(items => ({ slug: sec.slug, products: items }))
    )
    Promise.all([Promise.all(catFetches), fetchProducts(shopPetAllParams(query))]).then(([results, allProducts]) => {
      if (stale) return
      const map: Record<string, Product[]> = {}
      results.forEach(r => { map[r.slug] = r.products })
      setSectionData(map)
      setAllPetProducts(allProducts)
      setSectionLoading(false)
    })
    return () => { stale = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pet, sort, sectionedMode, seededSections])

  // Handle anchor scroll after section data loads
  useEffect(() => {
    if (!sectionedMode || sectionLoading) return
    const scrollToHash = () => {
      const hash = window.location.hash.slice(1)
      if (!hash) return
      setTimeout(() => {
        const el = document.getElementById(hash)
        if (el) el.scrollIntoView({ behavior: 'smooth' })
      }, 200)
    }
    scrollToHash()
    window.addEventListener('hashchange', scrollToHash)
    return () => window.removeEventListener('hashchange', scrollToHash)
  }, [sectionedMode, sectionLoading])

  const updateUrl = useCallback((updates: Record<string, string>) => {
    const p = new URLSearchParams(searchParams.toString())
    Object.entries(updates).forEach(([k, v]) => {
      if (v) p.set(k, v); else p.delete(k)
    })
    if (updates.page === undefined && !('page' in updates)) p.set('page', '1')
    // Native History API (Next keeps useSearchParams in sync with it): the URL
    // changes at once and the list refetches in the browser. router.push would
    // re-run the server page on every filter click now that it renders data.
    window.history.pushState(null, '', `/shop?${p.toString()}`)
  }, [searchParams])

  // Back to the top of the list: the buttons are at the bottom of it.
  function goToPage(next: number) {
    updateUrl({ page: String(next) })
    window.scrollTo({ top: 0 })
  }

  const petKey = pet.toLowerCase() === 'dog' ? 'dog' : pet.toLowerCase() === 'cat' ? 'cat' : ''
  const catName = categories.find(c => c.slug === cat)?.name ?? cat.replace(/-/g, ' ')
  const photo = petKey ? listingPhotos[petKey] : undefined
  const title = q ? (en ? `Results for “${q}”` : `“${q}”的搜索结果`)
    : cat && petKey ? (en ? `${petKey === 'dog' ? 'Dog' : 'Cat'} ${catName.toLowerCase()}` : `${petKey === 'dog' ? '狗狗' : '猫咪'} ${catName}`)
    : cat ? catName
    : petKey === 'dog' ? (en ? 'For dogs' : '狗狗用品')
    : petKey === 'cat' ? (en ? 'For cats' : '猫咪用品')
    : en ? 'Shop all' : '全部商品'
  const intro = !sectionedMode ? undefined
    : petKey === 'dog' ? (en ? 'Collars and leashes for the walk, toys for the yard, and a soft place to land afterwards.' : '出门用的项圈和牵引绳，院子里玩的玩具，还有回家后的小窝。')
    : petKey === 'cat' ? (en ? 'Something to chase, something to carry around, and somewhere to hide.' : '有得追，有得叼，还有地方躲。')
    : undefined

  const { sections, rest } = useMemo(() => groupIntoSections(sectionData, allPetProducts), [sectionData, allPetProducts])
  const count = sectionedMode ? sections.reduce((n, s) => n + s.products.length, rest.length) : total
  const busy = sectionedMode ? sectionLoading : loading

  const range = SHOP_PRICE_RANGES.findIndex(r => r.min === minP && r.max === maxP)
  const customRange = range === -1 && (minP || maxP)
  const filtered = !!(cat || minP || maxP)

  function pickPrice(value: string) {
    if (value === 'custom') return
    const r = SHOP_PRICE_RANGES[Number(value)]
    updateUrl({ minPrice: r?.min ?? '', maxPrice: r?.max ?? '', page: '1' })
  }

  const pets = [
    { value: '', label: en ? 'All' : '全部' },
    { value: 'dog', label: en ? 'Dogs' : '狗狗' },
    { value: 'cat', label: en ? 'Cats' : '猫咪' },
  ]

  return (
    <main className="container listing">
      <PageBanner title={title} intro={intro} photo={photo?.src} alt={photo && (en ? photo.alt : photo.altZh)} position={photo?.position} />

      <div className="shop-toolbar">
        <div className="shop-toolbar-chips">
          <div className="chips" role="group" aria-label={en ? 'Pet' : '宠物'}>
            {pets.map(p => (
              <button key={p.value} type="button" className="chip" aria-pressed={petKey === p.value} onClick={() => updateUrl({ pet: p.value, page: '1' })}>{p.label}</button>
            ))}
          </div>
          {categories.length > 0 && (
            <div className="chips" role="group" aria-label={en ? 'Category' : '分类'}>
              {categories.map(c => (
                <button key={c.id} type="button" className="chip" aria-pressed={cat === c.slug} onClick={() => updateUrl({ category: cat === c.slug ? '' : c.slug, page: '1' })}>{c.name}</button>
              ))}
            </div>
          )}
        </div>
        <div className="shop-toolbar-selects">
          {/* The sections of the by-pet page are not filtered by price. */}
          {!sectionedMode && (
            <select className="select" value={customRange ? 'custom' : String(range)} onChange={e => pickPrice(e.target.value)} aria-label={en ? 'Price' : '价格'}>
              <option value="-1">{en ? 'Any price' : '全部价格'}</option>
              {SHOP_PRICE_RANGES.map((r, i) => <option key={r.en} value={i}>{en ? r.en : r.zh}</option>)}
              {customRange && <option value="custom">{`$${minP || '0'} – ${maxP ? `$${maxP}` : '…'}`}</option>}
            </select>
          )}
          <select className="select" value={sort} onChange={e => updateUrl({ sort: e.target.value, page: '1' })} aria-label={en ? 'Sort products' : '商品排序'}>
            {sortOptions.map(o => <option key={o.value} value={o.value}>{en ? o.en : o.zh}</option>)}
          </select>
        </div>
      </div>

      <p className="listing-count" aria-live="polite">
        {busy ? (en ? 'Loading…' : '加载中…') : `${count} ${en ? (count === 1 ? 'product' : 'products') : '件商品'}`}
        {filtered && <button type="button" className="listing-clear" onClick={() => updateUrl({ category: '', minPrice: '', maxPrice: '', page: '1' })}>{en ? 'Clear filters' : '清除筛选'}</button>}
      </p>

      {busy ? (
        <ProductGridSkeleton count={8} />
      ) : count === 0 ? (
        <div className="page-empty">
          <p>{en ? 'Nothing matches those filters.' : '没有找到匹配的商品'}</p>
          <Link href="/shop" className="btn-primary">{en ? 'See everything' : '查看全部商品'}</Link>
        </div>
      ) : sectionedMode ? (
        <div className="shop-sections">
          {sections.map(sec => (
            <section key={sec.slug} id={sec.slug}>
              <h2>{en ? sec.en : sec.zh}</h2>
              <ProductGrid items={sec.products} />
            </section>
          ))}
          {rest.length > 0 && (
            <section id="all-products">
              {sections.length > 0 && <h2>{en ? 'More to see' : '更多商品'}</h2>}
              <ProductGrid items={rest} />
            </section>
          )}
        </div>
      ) : (
        <ProductGrid items={products} />
      )}

      {!sectionedMode && totalPages > 1 && (
        <nav className="pagination" aria-label={en ? 'Pages' : '分页'}>
          <button type="button" disabled={page <= 1} onClick={() => goToPage(page - 1)}><ChevronLeft size={18} aria-hidden="true" /> {en ? 'Previous' : '上一页'}</button>
          <span>{en ? `Page ${page} of ${totalPages}` : `第 ${page} 页，共 ${totalPages} 页`}</span>
          <button type="button" disabled={page >= totalPages} onClick={() => goToPage(page + 1)}>{en ? 'Next' : '下一页'} <ChevronRight size={18} aria-hidden="true" /></button>
        </nav>
      )}
    </main>
  )
}
