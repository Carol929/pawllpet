'use client'

import { useEffect, useRef } from 'react'
import Image, { getImageProps } from 'next/image'
import { ChevronLeft, ChevronRight, Expand } from 'lucide-react'
import 'photoswipe/style.css'

/**
 * Product photos: swipe on a phone, thumbnails beside the photo on a desktop,
 * and a click opens them full screen with pinch and wheel zoom (PhotoSwipe,
 * loaded on that first click).
 */
export function ProductGallery({ images, name, index, onIndex, zh }: { images: string[]; name: string; index: number; onIndex: (i: number) => void; zh: boolean }) {
  const track = useRef<HTMLDivElement>(null)
  // Set while the track is being scrolled by us, so its scroll events don't
  // report the photos passed on the way.
  const moving = useRef<ReturnType<typeof setTimeout> | null>(null)
  const settled = useRef(false)
  const many = images.length > 1

  useEffect(() => {
    const el = track.current
    if (!el || !el.scrollTo) return
    const left = index * el.clientWidth
    // Opening on a variant's own photo is not a movement the visitor made.
    const jump = !settled.current || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    settled.current = true
    if (Math.abs(el.scrollLeft - left) < 2) return
    if (moving.current) clearTimeout(moving.current)
    moving.current = setTimeout(() => { moving.current = null }, 600)
    el.scrollTo({ left, behavior: jump ? 'instant' : 'smooth' })
  }, [index])

  function onScroll() {
    const el = track.current
    if (!el || moving.current || el.clientWidth === 0) return
    const next = Math.round(el.scrollLeft / el.clientWidth)
    if (next !== index && next >= 0 && next < images.length) onIndex(next)
  }

  const step = (by: number) => onIndex((index + by + images.length) % images.length)

  async function zoom(start: number) {
    const { default: PhotoSwipe } = await import('photoswipe')
    const shown = track.current?.querySelectorAll('img')
    const slides = images.map((src, i) => {
      const large = getImageProps({ src, alt: '', width: 828, height: 828 }).props
      const img = shown?.[i]
      const ratio = img?.naturalWidth ? img.naturalHeight / img.naturalWidth : 1
      return { src: large.src, width: 1600, height: Math.round(1600 * ratio), alt: `${name}, photo ${i + 1}`, element: img ?? undefined, msrc: img?.currentSrc }
    })
    const viewer = new PhotoSwipe({ dataSource: slides, index: start, bgOpacity: 0.96, wheelToZoom: true, showHideAnimationType: 'fade', secondaryZoomLevel: 1.6, returnFocus: true })
    // A photo that had not loaded yet was assumed to be square.
    viewer.on('loadComplete', ({ content }) => {
      const el = content.element as HTMLImageElement | undefined
      if (!el?.naturalWidth) return
      const height = Math.round((content.width * el.naturalHeight) / el.naturalWidth)
      if (Math.abs(height - content.height) < 4) return
      content.height = height
      if (content.slide) {
        content.slide.height = height
        content.slide.calculateSize()
        content.slide.updateContentSize(true)
      }
    })
    viewer.on('change', () => onIndex(viewer.currIndex))
    viewer.init()
  }

  return (
    <div className={`gallery ${many ? 'gallery--many' : ''}`}>
      {many && (
        <div className="gallery-thumbs">
          {images.map((src, i) => (
            <button key={src + i} type="button" className="gallery-thumb" aria-pressed={i === index} onClick={() => onIndex(i)} aria-label={`${zh ? '第' : 'Photo '}${i + 1}${zh ? ' 张图' : ''}`}>
              <Image src={src} alt="" fill sizes="80px" />
            </button>
          ))}
        </div>
      )}
      <div className="gallery-stage">
        <div className="gallery-track" ref={track} onScroll={onScroll}>
          {images.map((src, i) => (
            <button key={src + i} type="button" className="gallery-photo" onClick={() => zoom(i)} tabIndex={i === index ? 0 : -1} aria-label={zh ? `放大第 ${i + 1} 张图` : `Zoom photo ${i + 1} of ${images.length}`}>
              <Image src={src} alt={i === 0 ? name : `${name}, photo ${i + 1}`} fill sizes="(max-width: 900px) 100vw, 55vw" priority={i === 0} />
            </button>
          ))}
        </div>
        <span className="gallery-zoom" aria-hidden="true"><Expand size={18} strokeWidth={1.6} /></span>
        {many && (
          <>
            <button type="button" className="gallery-step gallery-step--prev" onClick={() => step(-1)} aria-label={zh ? '上一张' : 'Previous photo'}><ChevronLeft size={20} strokeWidth={1.6} /></button>
            <button type="button" className="gallery-step gallery-step--next" onClick={() => step(1)} aria-label={zh ? '下一张' : 'Next photo'}><ChevronRight size={20} strokeWidth={1.6} /></button>
            <span className="gallery-count" aria-hidden="true">{index + 1} / {images.length}</span>
          </>
        )}
      </div>
    </div>
  )
}
