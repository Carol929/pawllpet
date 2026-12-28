import { ImageResponse } from 'next/og'
import { blogPosts } from '@/lib/static-data'

// Share card for Journal articles. The article page sets its own openGraph
// block, which drops the site-wide image from app/opengraph-image.tsx — so
// shared links to a guide had no preview image at all.
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export const alt = 'PawLL Journal'

export default async function OpengraphImage(props: { params: Promise<{ slug: string }> }) {
  const { slug } = await props.params
  const title = blogPosts.find(p => p.slug === slug)?.title ?? 'Pet Care Tips & Guides'

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px 80px',
          background: '#F4EEE4',
          color: '#382D27',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 34, color: '#936044' }}>
          <div style={{ fontWeight: 700 }}>PawLL Journal</div>
        </div>
        <div style={{ display: 'flex', fontSize: title.length > 44 ? 64 : 76, fontWeight: 700, lineHeight: 1.12, letterSpacing: -2 }}>
          {title}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <div style={{ width: 120, height: 6, background: '#936044', borderRadius: 3 }} />
          <div style={{ fontSize: 30, color: '#74685F' }}>pawllpet.com</div>
        </div>
      </div>
    ),
    size,
  )
}
