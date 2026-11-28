'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { ProductGrid } from '@/components/ProductGrid'
import { HeroCarousel } from '@/components/HeroCarousel'
import { TrustBar, ValueMarquee, WhyPawll, ShopByPet } from '@/components/HomeSections'
import { RecentlyViewed } from '@/components/RecentlyViewed'
import { CustomerLove } from '@/components/CustomerLove'
import { Reveal } from '@/components/Reveal'
import { useLocale } from '@/lib/i18n'
import { useAuth } from '@/lib/auth-context'
import { collections } from '@/lib/collections'
import type { HomepageData } from '@/lib/homepage'
import { Product } from '@/lib/product-types'
import { PawPrint } from 'lucide-react'

interface PetData { id: string; name: string; type: string }

/**
 * Interactive part of the home page. The product lists arrive from the server
 * (app/page.tsx) so they are in the first HTML response — search engines and
 * link previews see real products, not an empty shell. Only the signed-in
 * extras (pet-based picks) are fetched in the browser.
 */
export function HomePageClient({ initial }: { initial: HomepageData }) {
  const { t, locale } = useLocale()
  const { user } = useAuth()
  const [allProducts, setAllProducts] = useState<Product[]>(initial.allProducts)
  const [newArrivals, setNewArrivals] = useState<Product[]>(initial.newArrivals)
  const [best, setBest] = useState<Product[]>(initial.bestSellers)
  const [pets, setPets] = useState<PetData[]>([])
  const [petRecs, setPetRecs] = useState<Product[]>([])

  // Fallback only: if the server render had no products (database hiccup),
  // try once more from the browser instead of leaving the page empty.
  const needsFallback = initial.allProducts.length === 0
  useEffect(() => {
    if (!needsFallback) return
    fetch('/api/homepage')
      .then(r => r.json())
      .then(data => {
        setAllProducts(data.allProducts || [])
        setNewArrivals(data.newArrivals || [])
        setBest(data.bestSellers || [])
      })
      .catch(() => {})
  }, [needsFallback])

  // Fetch pets and personalized recommendations
  useEffect(() => {
    if (!user) { setPets([]); setPetRecs([]); return }
    fetch('/api/pets')
      .then(r => r.json())
      .then((petList: PetData[]) => {
        setPets(petList)
        if (petList.length > 0) {
          const petType = petList[0].type // Use first pet's type
          fetch(`/api/products?petType=${petType}&limit=4`)
            .then(r => r.json())
            .then(data => setPetRecs(data.products || []))
            .catch(() => {})
        }
      })
      .catch(() => {})
  }, [user])

  const petNames = pets.map(p => p.name).join(' & ')
  const zh = locale === 'zh'

  return (
    <main className="container page-stack">
      {/* The hero is pure imagery, so the page-level heading lives here for
          search engines and screen readers. */}
      <h1 className="sr-only">PawLL — Premium Pet Supplies for Dogs &amp; Cats</h1>
      <HeroCarousel />
      <TrustBar />
      <ShopByPet />

      {/* Category landing pages — plain links so they are crawlable */}
      <nav className="collection-chips" aria-label={zh ? '按系列选购' : 'Shop by collection'}>
        <span className="collection-chips-label">{zh ? '按系列选购' : 'Shop by collection'}</span>
        {collections.map(c => (
          <Link key={c.slug} href={`/collections/${c.slug}`} className="collection-chip">
            {zh ? c.navLabelZh : c.navLabel}
          </Link>
        ))}
      </nav>

      {/* Personalized Recommendations */}
      {pets.length > 0 && petRecs.length > 0 && (
        <Reveal>
          <section className="section-oval section-oval--personalized">
            <h2>
              <PawPrint size={22} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              {zh ? `为 ${petNames} 推荐` : `Picks for ${petNames}`}
            </h2>
            <ProductGrid items={petRecs} />
          </section>
        </Reveal>
      )}

      {/* Pet Quiz CTA. (This used to promise "+ a free gift": the quiz looks
          for a product named "quiz-gift" and none exists, so nothing was ever
          added. Put the promise back only together with a real gift product.) */}
      <Reveal>
        <section className="quiz-cta">
          <PawPrint size={32} />
          <div>
            <h2>{zh ? '不知道买什么？试试宠物问卷！' : "Not sure what to get? Take the Pet Quiz!"}</h2>
            <p>{zh ? '回答几个问题，获得个性化推荐' : 'Answer a few questions for personalized picks'}</p>
          </div>
          <Link href="/pet-quiz" className="btn-primary">{zh ? '开始问卷' : 'Take the Quiz'} →</Link>
        </section>
      </Reveal>

      {newArrivals.length > 0 && (
        <section className="section-oval section-oval--arrivals">
          <span className="home-eyebrow">{zh ? '新品上架' : 'Just landed'}</span>
          <h2 style={{ marginTop: 0 }}>{t('home', 'newArrivals')}</h2>
          <ProductGrid items={newArrivals} />
        </section>
      )}

      <ValueMarquee />

      {best.length > 0 && (
        <section className="section-oval section-oval--best">
          <span className="home-eyebrow">{zh ? '人气之选' : 'Crowd favorites'}</span>
          <h2 style={{ marginTop: 0 }}>{t('home', 'bestSellers')}</h2>
          <ProductGrid items={best} />
        </section>
      )}

      <WhyPawll />

      <CustomerLove />

      <section className="section-oval">
        <h2>{t('home', 'allProducts')}</h2>
        <ProductGrid items={allProducts} />
      </section>

      <RecentlyViewed />
    </main>
  )
}
