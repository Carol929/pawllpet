import Image from 'next/image'
import type { ReactNode } from 'react'

/** Heading of a listing page: title and intro beside a photo of the products in use. */
export function PageBanner({ title, intro, photo, alt = '', position = '50% 50%', before, children }: {
  title: string
  intro?: string
  photo?: string
  alt?: string
  position?: string
  before?: ReactNode
  children?: ReactNode
}) {
  if (!photo) {
    return (
      <header className="page-head">
        {before}
        <h1 className="page-title">{title}</h1>
        {intro && <p className="page-subtitle">{intro}</p>}
        {children}
      </header>
    )
  }
  return (
    <header>
      {before}
      <div className="banner">
        <div className="banner-text">
          <h1 className="page-title">{title}</h1>
          {intro && <p>{intro}</p>}
          {children}
        </div>
        <div className="banner-photo">
          <Image src={photo} alt={alt} fill priority sizes="(max-width: 800px) 100vw, 50vw" style={{ objectPosition: position }} />
        </div>
      </div>
    </header>
  )
}
