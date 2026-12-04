'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import Image from 'next/image'
import { ChevronLeft, ChevronRight } from 'lucide-react'

const slides = [
  {
    // The lettering in this image reads "love for every paw" (the word "Eco"
    // was painted out of the original art when the old tagline was retired).
    src: '/banner-love.jpg',
    alt: 'PawLL Pet — love for every paw: a ginger cat and a golden retriever sitting side by side',
  },
  {
    src: '/mainpage.jpg',
    alt: 'PawLL Pet - Premium pet essentials',
  },
]

// Infinite loop: clone last slide before first, and first slide after last
// Layout: [clone-last] [slide0] [slide1] [clone-first]
// Index:      0           1        2          3
const loopSlides = [
  slides[slides.length - 1], // clone of last
  ...slides,
  slides[0], // clone of first
]

export function HeroCarousel() {
  const [pos, setPos] = useState(1) // Start at real first slide (index 1)
  const [transitioning, setTransitioning] = useState(true)
  const [paused, setPaused] = useState(false)
  const [reduced, setReduced] = useState(false)
  const touchStartX = useRef(0)
  const touchStartY = useRef(0)
  const autoplayRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Respect prefers-reduced-motion: no autoplay, no sliding transition.
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(mq.matches)
    const onChange = () => setReduced(mq.matches)
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])

  const realIndex = ((pos - 1) % slides.length + slides.length) % slides.length

  const goTo = useCallback((index: number) => {
    setTransitioning(true)
    setPos(index)
  }, [])

  const next = useCallback(() => goTo(pos + 1), [pos, goTo])
  const prev = useCallback(() => goTo(pos - 1), [pos, goTo])

  // Handle snap-back when reaching clone slides
  function handleTransitionEnd() {
    if (pos <= 0) {
      // Reached clone of last → jump to real last (no animation)
      setTransitioning(false)
      setPos(slides.length)
    } else if (pos >= slides.length + 1) {
      // Reached clone of first → jump to real first (no animation)
      setTransitioning(false)
      setPos(1)
    }
  }

  // Re-enable transition after snap-back
  useEffect(() => {
    if (!transitioning) {
      const id = requestAnimationFrame(() => setTransitioning(true))
      return () => cancelAnimationFrame(id)
    }
  }, [transitioning])

  // Autoplay (disabled under reduced-motion)
  useEffect(() => {
    if (paused || reduced) return
    autoplayRef.current = setInterval(() => {
      setTransitioning(true)
      setPos(p => p + 1)
    }, 5000)
    return () => { if (autoplayRef.current) clearInterval(autoplayRef.current) }
  }, [paused, reduced])

  function handleTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0].clientX
    touchStartY.current = e.touches[0].clientY
  }

  function handleTouchEnd(e: React.TouchEvent) {
    const dx = e.changedTouches[0].clientX - touchStartX.current
    const dy = e.changedTouches[0].clientY - touchStartY.current
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 50) {
      if (dx < 0) next(); else prev()
    }
  }

  return (
    <div
      className="hero-carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div
        className="hero-carousel-track"
        style={{
          transform: `translateX(-${pos * 100}%)`,
          transition: transitioning && !reduced ? 'transform 0.5s ease' : 'none',
        }}
        onTransitionEnd={handleTransitionEnd}
      >
        {loopSlides.map((slide, i) => (
          <div key={i} className="hero-carousel-slide">
            <Image src={slide.src} alt={slide.alt} width={1200} height={480} sizes="100vw" priority={i <= 2} />
          </div>
        ))}
      </div>

      {/* Living-hero light: a slow breathing glow + a one-shot sheen that replays
          on each slide change (keyed by realIndex). Decorative, over the frame. */}
      <div className="hero-glow" aria-hidden="true" />
      <div className="hero-sheen" key={realIndex} aria-hidden="true" />

      <button className="hero-carousel-arrow hero-carousel-arrow--left" onClick={prev} aria-label="Previous slide">
        <ChevronLeft size={22} />
      </button>
      <button className="hero-carousel-arrow hero-carousel-arrow--right" onClick={next} aria-label="Next slide">
        <ChevronRight size={22} />
      </button>

      <div className="hero-carousel-dots">
        {slides.map((_, i) => (
          <button
            key={i}
            className={`hero-carousel-dot ${i === realIndex ? 'hero-carousel-dot--active' : ''}`}
            onClick={() => goTo(i + 1)}
            aria-label={`Go to slide ${i + 1}`}
          />
        ))}
      </div>
    </div>
  )
}
