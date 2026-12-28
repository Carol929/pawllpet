import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { ImageResponse } from 'next/og'
import { journalPhotos } from '@/lib/journal-feed'
import { blogPosts } from '@/lib/static-data'

// Tall 2:3 image for Pinterest (the 1200x630 share card shows as a thin strip
// there). Rendered at build time; the RSS feed points at it.
export const dynamic = 'force-static'
export const dynamicParams = false

export function generateStaticParams() {
  return blogPosts.filter((p) => journalPhotos[p.slug]).map((p) => ({ slug: p.slug }))
}

export async function GET(_req: Request, props: { params: Promise<{ slug: string }> }) {
  const { slug } = await props.params
  const post = blogPosts.find((p) => p.slug === slug)
  const photo = journalPhotos[slug]
  if (!post || !photo) return new Response('Not found', { status: 404 })

  const file = await readFile(path.join(process.cwd(), 'public', 'lifestyle', photo))
  const src = `data:image/jpeg;base64,${file.toString('base64')}`

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        background: '#faf8f5',
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- rendered to a PNG, not to the page */}
      <img src={src} alt="" width={1000} height={1080} style={{ objectFit: 'cover' }} />
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '48px 64px',
          color: '#1f2e44',
          fontFamily: 'sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            fontSize: post.title.length > 40 ? 68 : 78,
            fontWeight: 800,
            lineHeight: 1.12,
            letterSpacing: -2,
          }}
        >
          {post.title}
        </div>
        <div style={{ display: 'flex', fontSize: 34, color: '#8a6a45' }}>pawllpet.com</div>
      </div>
    </div>,
    { width: 1000, height: 1500 },
  )
}
