'use client'

import { getImageProps } from 'next/image'
import Link from 'next/link'
import { useLocale } from '@/lib/i18n'

/**
 * Home page opening. One still photo instead of a carousel: the headline and
 * buttons are real text beside it, so they are readable by search engines and
 * screen readers and never slide away mid-sentence.
 *
 * Wide screens get the long crop with empty backdrop on the left for the text;
 * smaller ones get a tighter crop under the text.
 */
export function Hero() {
  const { locale } = useLocale()
  const zh = locale === 'zh'
  const alt = zh ? '橘猫和金毛犬并排坐在编织地毯上' : 'An orange cat and a golden retriever sitting side by side on a woven rug'

  const { props: { srcSet: wide } } = getImageProps({ alt, src: '/lifestyle/hero-wide.jpg', width: 2400, height: 960, sizes: '100vw' })
  const { props: { srcSet: tall, ...img } } = getImageProps({ alt, src: '/lifestyle/hero-tall.jpg', width: 1200, height: 900, sizes: '100vw' })

  return (
    <section className="hero">
      <picture className="hero-photo">
        <source media="(min-width: 900px)" srcSet={wide} sizes="100vw" />
        <source srcSet={tall} sizes="100vw" />
        {/* eslint-disable-next-line jsx-a11y/alt-text -- alt comes from getImageProps */}
        <img {...img} loading="eager" fetchPriority="high" />
      </picture>
      <div className="container hero-inner">
        <div className="hero-text">
          <h1><span className="sr-only">PawLL, pet supplies for dogs and cats. </span>Love for every paw.</h1>
          <p>
            {zh
              ? '为猫咪和狗狗用心挑选的日常用品，陪你们过好在一起的每一天。'
              : 'Thoughtfully chosen essentials for a happier life together.'}
          </p>
          <div className="hero-actions">
            <Link href="/shop?pet=dog" className="btn-primary">{zh ? '选购狗狗用品' : 'Shop Dogs'}</Link>
            <Link href="/shop?pet=cat" className="btn-secondary">{zh ? '选购猫咪用品' : 'Shop Cats'}</Link>
          </div>
        </div>
      </div>
    </section>
  )
}
