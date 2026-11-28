'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { ProductGrid } from '@/components/ProductGrid'
import { ProductGridSkeleton } from '@/components/ProductGridSkeleton'
import { useProducts, type InitialProducts } from '@/lib/use-products'
import { useLocale } from '@/lib/i18n'
import { Product } from '@/lib/product-types'
import {
  SHOP_CATEGORY_SECTIONS,
  SHOP_PAGE_SIZE,
  isSectionedMode,
  readShopQuery,
  shopListParams,
  shopPetAllParams,
  shopSectionParams,
} from '@/lib/shop-params'
import { SlidersHorizontal, X, ChevronLeft, ChevronRight } from 'lucide-react'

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
  const router = useRouter()
  const { locale } = useLocale()
  const en = locale !== 'zh'

  const [categories, setCategories] = useState<Category[]>(initial?.categories ?? [])
  const [showFilters, setShowFilters] = useState(false)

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

  const activeFilterCount = [cat, minP, maxP].filter(Boolean).length

  const petLabel = pet === 'dog' || pet === 'Dog' ? (en ? 'Dogs' : '狗狗') : pet === 'cat' || pet === 'Cat' ? (en ? 'Cats' : '猫猫') : ''

  // Sections that actually have products (an empty category is not shown).
  const filledSections = SHOP_CATEGORY_SECTIONS.filter(sec => (sectionData[sec.slug] || []).length > 0)

  return (
    <main className="container page-stack">
      <div className="shop-header">
        <h1>
          {q ? `${en ? 'Search' : '搜索'}: "${q}"`
            : sectionedMode ? `${en ? 'Shop for' : '购物'} ${petLabel}`
            : en ? 'Shop All' : '全部商品'}
        </h1>
        <div className="shop-controls">
          {!sectionedMode && (
            <button className="shop-filter-toggle" onClick={() => setShowFilters(!showFilters)}>
              <SlidersHorizontal size={16} />
              {en ? 'Filters' : '筛选'}
              {activeFilterCount > 0 && <span className="shop-filter-badge">{activeFilterCount}</span>}
            </button>
          )}
          <select className="shop-sort" value={sort} onChange={e => updateUrl({ sort: e.target.value, page: '1' })} aria-label={en ? 'Sort products' : '商品排序'}>
            {sortOptions.map(o => <option key={o.value} value={o.value}>{en ? o.en : o.zh}</option>)}
          </select>
        </div>
      </div>

      {/* Sectioned mode: categories as sections */}
      {sectionedMode ? (
        <div className="shop-sections">
          {sectionLoading ? (
            <ProductGridSkeleton count={8} />
          ) : (
            <>
              {/* Quick nav */}
              {filledSections.length > 1 && (
                <nav className="shop-section-nav">
                  {filledSections.map(sec => (
                    <a key={sec.slug} href={`#${sec.slug}`} className="shop-section-nav-link"
                      onClick={e => {
                        e.preventDefault()
                        const el = document.getElementById(sec.slug)
                        if (el) el.scrollIntoView({ behavior: 'smooth' })
                      }}>
                      {en ? sec.en : sec.zh}
                    </a>
                  ))}
                </nav>
              )}

              {filledSections.map(sec => (
                <section key={sec.slug} className="shop-category-section">
                  <h2 id={sec.slug} className="shop-section-title">{en ? sec.en : sec.zh}</h2>
                  <ProductGrid items={sectionData[sec.slug] || []} />
                </section>
              ))}
              {(() => {
                const shownIds = new Set(
                  filledSections.flatMap(sec => (sectionData[sec.slug] || []).map(p => p.id))
                )
                const remaining = allPetProducts.filter(p => !shownIds.has(p.id))
                if (remaining.length === 0) {
                  return filledSections.length === 0
                    ? <p className="shop-section-empty">{en ? 'No products yet' : '暂无商品'}</p>
                    : null
                }
                return (
                  <section id="all-products" className="shop-category-section">
                    <h2 className="shop-section-title">{en ? 'All Products' : '全部商品'}</h2>
                    <ProductGrid items={remaining} />
                  </section>
                )
              })()}
            </>
          )}
        </div>
      ) : (
        /* Normal mode: single list with filters */
        <div className={`shop-layout ${showFilters ? 'shop-layout--filters-open' : ''}`}>
          <aside className={`shop-filters ${showFilters ? 'shop-filters--open' : ''}`}>
            <div className="shop-filters-header">
              <h3>{en ? 'Filters' : '筛选'}</h3>
              <button className="shop-filters-close" onClick={() => setShowFilters(false)} aria-label={en ? 'Close filters' : '关闭筛选'}><X size={18} /></button>
            </div>

            {categories.length > 0 && (
              <div className="filter-group">
                <h4>{en ? 'Category' : '分类'}</h4>
                {categories.map(c => (
                  <label key={c.id} className="filter-checkbox">
                    <input type="radio" name="cat" checked={cat === c.slug} onChange={() => updateUrl({ category: cat === c.slug ? '' : c.slug, page: '1' })} />
                    <span>{c.name}</span>
                  </label>
                ))}
                {cat && <button className="filter-clear" onClick={() => updateUrl({ category: '', page: '1' })}>{en ? 'Clear' : '清除'}</button>}
              </div>
            )}

            <div className="filter-group">
              <h4>{en ? 'Price Range' : '价格范围'}</h4>
              <div className="filter-price-inputs">
                <input type="number" placeholder="Min" value={minP} onChange={e => updateUrl({ minPrice: e.target.value, page: '1' })} min="0" step="1" />
                <span>—</span>
                <input type="number" placeholder="Max" value={maxP} onChange={e => updateUrl({ maxPrice: e.target.value, page: '1' })} min="0" step="1" />
              </div>
            </div>

            {activeFilterCount > 0 && (
              <button className="filter-clear-all" onClick={() => updateUrl({ category: '', minPrice: '', maxPrice: '', page: '1' })}>
                {en ? 'Clear All Filters' : '清除所有筛选'}
              </button>
            )}
          </aside>

          <div className="shop-products">
            <div className="shop-results-count">
              {total} {en ? (total === 1 ? 'product' : 'products') : '个商品'}
            </div>

            {loading ? (
              <ProductGridSkeleton count={SHOP_PAGE_SIZE} />
            ) : products.length > 0 ? (
              <ProductGrid items={products} />
            ) : (
              <div className="shop-empty">
                <p>{en ? 'No products found matching your filters.' : '没有找到匹配的商品'}</p>
                <button className="btn-secondary" onClick={() => router.push('/shop')}>
                  {en ? 'Clear Filters' : '清除筛选'}
                </button>
              </div>
            )}

            {totalPages > 1 && (
              <div className="shop-pagination">
                <button disabled={page <= 1} onClick={() => updateUrl({ page: String(page - 1) })}>
                  <ChevronLeft size={16} /> {en ? 'Prev' : '上一页'}
                </button>
                <div className="shop-pagination-pages">
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter(p => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
                    .map((p, idx, arr) => (
                      <span key={p}>
                        {idx > 0 && arr[idx - 1] !== p - 1 && <span className="shop-pagination-dots">...</span>}
                        <button className={`shop-page-btn ${p === page ? 'shop-page-btn--active' : ''}`} onClick={() => updateUrl({ page: String(p) })}>
                          {p}
                        </button>
                      </span>
                    ))}
                </div>
                <button disabled={page >= totalPages} onClick={() => updateUrl({ page: String(page + 1) })}>
                  {en ? 'Next' : '下一页'} <ChevronRight size={16} />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  )
}
