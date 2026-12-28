'use client'

import Image from 'next/image'
import type { ReactNode } from 'react'
import type { Product } from '@/lib/product-types'
import { optionValues, type OptionLabel } from '@/lib/variant-options'
import type { VariantChoice } from '@/lib/use-variant-choice'

const LABELS: Record<OptionLabel, { en: string; zh: string }> = {
  color: { en: 'Color', zh: '颜色' },
  pattern: { en: 'Pattern', zh: '花色' },
  size: { en: 'Size', zh: '尺码' },
  set: { en: 'Set', zh: '套装' },
  style: { en: 'Style', zh: '款式' },
}

/** "Select a size", for the buy button while a choice is still open. */
export function choosePrompt(label: OptionLabel, zh: boolean): string {
  return zh ? `请选择${LABELS[label].zh}` : `Select a ${LABELS[label].en.toLowerCase()}`
}

export function VariantPicker({ product, choice, zh, sizeGuide }: { product: Product; choice: VariantChoice; zh: boolean; sizeGuide?: ReactNode }) {
  const variants = product.variants ?? []
  const images = product.images ?? []
  if (variants.length === 0) return null
  const { options, values, pick } = choice
  const pricesDiffer = new Set(variants.map((v) => v.price)).size > 1

  return (
    <div className="picker">
      {options.labels.map((label, level) => {
        const available = optionValues(options, level, values[0] ?? undefined)
        const matches = (value: string) =>
          variants.filter((_, i) => options.parts[i][level] === value && (level === 0 || options.parts[i][0] === values[0]))
        const photos = available.map((value) => matches(value)[0]?.imageIndex)
        // Photo swatches only when every option has its own picture.
        const withPhotos = level === 0 && available.length > 1 && new Set(photos).size === available.length && photos.every((i) => i != null && images[i])
        const sizes = label === 'size' || label === 'set'
        return (
          <div key={label} className="picker-group" role="group" aria-label={LABELS[label][zh ? 'zh' : 'en']}>
            <div className="picker-head">
              <span className="picker-label">{LABELS[label][zh ? 'zh' : 'en']}</span>
              {values[level] && <span className="picker-current">{values[level]}</span>}
              {sizes && sizeGuide}
            </div>
            <div className={withPhotos ? 'picker-photos' : 'picker-pills'}>
              {available.map((value, i) => {
                const own = matches(value)
                const soldOut = own.every((v) => v.stock <= 0)
                const showPrice = pricesDiffer && options.labels.length === 1
                return (
                  <button
                    key={value}
                    type="button"
                    className={`${withPhotos ? 'picker-photo' : 'picker-pill'} ${soldOut ? 'picker--out' : ''}`}
                    aria-pressed={values[level] === value}
                    aria-label={`${value}${showPrice ? `, $${own[0].price.toFixed(2)}` : ''}${soldOut ? (zh ? '，缺货' : ', sold out') : ''}`}
                    onClick={() => pick(level, value)}
                  >
                    {withPhotos && (
                      <span className="picker-thumb">
                        <Image src={images[photos[i] as number]} alt="" fill sizes="80px" />
                      </span>
                    )}
                    <span>{value}</span>
                    {showPrice && <span className="picker-price">${own[0].price.toFixed(2)}</span>}
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
