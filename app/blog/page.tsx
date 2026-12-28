import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { PageBanner } from '@/components/PageBanner'
import { blogPhotos } from '@/lib/blog-photos'
import { blogPosts } from '@/lib/static-data'

export const metadata: Metadata = {
  title: 'Journal — Pet Care Tips & Guides',
  description: 'The PawLL Journal: practical pet care guides, product safety notes, and enrichment ideas for dogs and cats.',
  alternates: { canonical: '/blog', types: { 'application/rss+xml': '/blog/rss.xml' } },
}

const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })

export default function Page() {
  const posts = [...blogPosts].sort((a, b) => b.date.localeCompare(a.date))
  const [latest, ...rest] = posts
  const cover = blogPhotos[latest.slug]
  return (
    <main className="container listing">
      <PageBanner title="Journal" intro="Practical guides for living well with dogs and cats." />

      <article className="journal-lead">
        {cover && (
          <Link href={`/blog/${latest.slug}`} className="journal-lead-img" tabIndex={-1} aria-hidden="true">
            <Image src={cover.src} alt="" fill priority sizes="(max-width: 900px) 100vw, 55vw" style={{ objectPosition: cover.position }} />
          </Link>
        )}
        <div>
          <p className="blog-meta">{formatDate(latest.date)}</p>
          <h2><Link href={`/blog/${latest.slug}`}>{latest.title}</Link></h2>
          <p className="journal-excerpt">{latest.excerpt}</p>
          <Link href={`/blog/${latest.slug}`} className="text-link" aria-label={`Read ${latest.title}`}>Read the guide</Link>
        </div>
      </article>

      <div className="tiles journal-tiles">
        {rest.map(p => {
          const photo = blogPhotos[p.slug]
          return (
            <article key={p.slug}>
              <Link href={`/blog/${p.slug}`} className="tile">
                {photo && <span className="tile-img"><Image src={photo.src} alt="" fill sizes="(max-width: 700px) 100vw, 33vw" style={{ objectPosition: photo.position }} /></span>}
                <span className="blog-meta">{formatDate(p.date)}</span>
                <h2 className="tile-title">{p.title}</h2>
                <p className="tile-note">{p.excerpt}</p>
              </Link>
            </article>
          )
        })}
      </div>
    </main>
  )
}
