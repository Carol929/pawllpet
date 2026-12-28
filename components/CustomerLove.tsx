'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Star } from 'lucide-react'
import { useLocale } from '@/lib/i18n'
import { Reveal } from '@/components/Reveal'
import { SectionHead } from '@/components/HomeSections'

interface RecentReview {
  id: string
  rating: number
  title: string | null
  body: string | null
  author: string
  product: { name: string; slug: string }
}

// Only show the section when there's enough REAL feedback to feel credible.
const MIN_REVIEWS = 3

/**
 * Homepage "what pet parents say" — real customer reviews only. Renders nothing
 * until there are at least MIN_REVIEWS with written feedback, so it never shows
 * placeholder or fabricated content.
 */
export function CustomerLove() {
  const { locale } = useLocale()
  const zh = locale === 'zh'
  const [reviews, setReviews] = useState<RecentReview[]>([])

  useEffect(() => {
    fetch('/api/reviews/recent')
      .then((r) => r.json())
      .then((data: RecentReview[]) => setReviews(Array.isArray(data) ? data.slice(0, 6) : []))
      .catch(() => {})
  }, [])

  if (reviews.length < MIN_REVIEWS) return null

  return (
    <section className="container">
      <SectionHead title={zh ? '养宠人怎么说' : 'From people who bought it'} />
      <Reveal className="review-wall">
        {reviews.map((r) => (
          <figure className="review-card" key={r.id}>
            <div className="review-stars" role="img" aria-label={`${r.rating} out of 5 stars`}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Star key={n} size={15} strokeWidth={1.5} fill={n <= r.rating ? 'currentColor' : 'none'} aria-hidden="true" />
              ))}
            </div>
            <blockquote>
              {r.title && <p className="review-title">{r.title}</p>}
              {r.body && <p className="review-body">{r.body}</p>}
            </blockquote>
            <figcaption>
              {r.author}, <Link href={`/products/${r.product.slug}`}>{r.product.name}</Link>
            </figcaption>
          </figure>
        ))}
      </Reveal>
    </section>
  )
}
