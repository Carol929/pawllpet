import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { blogPosts } from '@/lib/static-data'
import { getArticle } from '@/lib/blog-content'
import { blogPhotos } from '@/lib/blog-photos'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://pawllpet.com'

const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })

export function generateStaticParams() {
  return blogPosts.map(p => ({ slug: p.slug }))
}

export async function generateMetadata(props: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const params = await props.params
  const post = blogPosts.find(p => p.slug === params.slug)
  if (!post) return {}
  return {
    title: post.title,
    description: post.excerpt,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: { title: post.title, description: post.excerpt, type: 'article', publishedTime: post.date },
  }
}

export default async function Page(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params
  const post = blogPosts.find(p => p.slug === params.slug)
  const article = getArticle(params.slug)
  if (!post || !article) return notFound()

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.excerpt,
    url: `${siteUrl}/blog/${post.slug}`,
    datePublished: article.date,
    author: { '@type': 'Organization', name: 'PawLL' },
    publisher: { '@id': `${siteUrl}/#organization` },
  }

  const cover = blogPhotos[post.slug]
  const more = blogPosts.filter(p => p.slug !== post.slug).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3)

  return (
    <main className="container listing">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="blog-article">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <Link href="/blog">Journal</Link>
        <span aria-current="page">{post.title}</span>
      </nav>
      <h1>{post.title}</h1>
      <p className="blog-meta">{formatDate(article.date)}, {article.readMinutes} min read</p>
      {cover && <div className="blog-cover"><Image src={cover.src} alt={cover.alt} fill priority sizes="(max-width: 900px) 100vw, 820px" style={{ objectPosition: cover.position }} /></div>}
      {article.intro.map((p, i) => (
        <p key={i} className="blog-intro">{p}</p>
      ))}
      {article.sections.map(section => (
        <section key={section.heading}>
          <h2>{section.heading}</h2>
          {section.paragraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          {section.list && (
            <ul>
              {section.list.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          )}
          {section.shop && (
            <p className="blog-shop">
              {section.shop.map(link => (
                <Link key={link.href} href={link.href}>{link.label}</Link>
              ))}
            </p>
          )}
        </section>
      ))}
      <p className="blog-cta">
        <Link href={article.cta.href} className="btn-primary">{article.cta.text}</Link>
      </p>
      </article>

      <section className="blog-more">
        <h2>More from the Journal</h2>
        <div className="tiles">
          {more.map(p => {
            const photo = blogPhotos[p.slug]
            return (
              <Link key={p.slug} href={`/blog/${p.slug}`} className="tile">
                {photo && <span className="tile-img"><Image src={photo.src} alt="" fill sizes="(max-width: 700px) 100vw, 33vw" style={{ objectPosition: photo.position }} /></span>}
                <h3 className="tile-title">{p.title}</h3>
              </Link>
            )
          })}
        </div>
      </section>
    </main>
  )
}
