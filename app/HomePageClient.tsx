'use client'

import { useState, useEffect } from 'react'
import { ProductGrid } from '@/components/ProductGrid'
import { Hero } from '@/components/Hero'
import { GivingBand, QuizBand, SectionHead, ShopByMoment, ShopByPet, StoryBand, TrustBar } from '@/components/HomeSections'
import { RecentlyViewed } from '@/components/RecentlyViewed'
import { CustomerLove } from '@/components/CustomerLove'
import { useLocale } from '@/lib/i18n'
import { useAuth } from '@/lib/auth-context'
import type { HomepageData } from '@/lib/homepage'
import { Product } from '@/lib/product-types'

interface PetData { id: string; name: string; type: string }

/**
 * Interactive part of the home page. The product lists arrive from the server
 * (app/page.tsx) so they are in the first HTML response — search engines and
 * link previews see real products, not an empty shell. Only the signed-in
 * extras (pet-based picks) are fetched in the browser.
 */
export function HomePageClient({ initial }: { initial: HomepageData }) {
  const { locale } = useLocale()
  const { user } = useAuth()
  const [newArrivals, setNewArrivals] = useState<Product[]>(initial.newArrivals)
  const [best, setBest] = useState<Product[]>(initial.bestSellers)
  const [pets, setPets] = useState<PetData[]>([])
  const [petRecs, setPetRecs] = useState<Product[]>([])

  // Fallback only: if the server render had no products (database hiccup),
  // try once more from the browser instead of leaving the page empty.
  const needsFallback = initial.newArrivals.length === 0 && initial.bestSellers.length === 0
  useEffect(() => {
    if (!needsFallback) return
    fetch('/api/homepage')
      .then(r => r.json())
      .then(data => {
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
    <main className="home">
      <Hero />
      <TrustBar />
      <ShopByPet />

      {pets.length > 0 && petRecs.length > 0 && (
        <section className="container">
          <SectionHead title={zh ? `为 ${petNames} 推荐` : `Picks for ${petNames}`} />
          <ProductGrid items={petRecs} />
        </section>
      )}

      {best.length > 0 && (
        <section className="container">
          <SectionHead title={zh ? '热销商品' : 'Best sellers'} href="/best-sellers" link={zh ? '查看全部' : 'See all best sellers'} />
          <ProductGrid items={best} />
        </section>
      )}

      <ShopByMoment />

      {newArrivals.length > 0 && (
        <section className="container">
          <SectionHead title={zh ? '新品上架' : 'New arrivals'} href="/new-arrivals" link={zh ? '查看全部' : 'See all new arrivals'} />
          <ProductGrid items={newArrivals} />
        </section>
      )}

      <StoryBand />
      <GivingBand />
      <CustomerLove />
      <QuizBand />
      <RecentlyViewed />
    </main>
  )
}
