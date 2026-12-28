'use client'

import { Truck, Check } from 'lucide-react'
import { useLocale } from '@/lib/i18n'
import { FREE_STANDARD_THRESHOLD } from '@/lib/shipping-rates'

/**
 * Goal-gradient free-shipping progress bar. Pure display — reads the cart
 * subtotal it's handed and never touches checkout/payment logic. The threshold
 * defaults to the FREE_STANDARD_THRESHOLD the checkout enforces.
 */
export function FreeShipBar({ subtotal, threshold = FREE_STANDARD_THRESHOLD }: { subtotal: number; threshold?: number }) {
  const zh = useLocale().locale === 'zh'
  const remaining = Math.max(0, threshold - subtotal)
  const pct = Math.min(100, threshold > 0 ? (subtotal / threshold) * 100 : 100)
  const unlocked = remaining <= 0
  return (
    <div className={`freeship ${unlocked ? 'freeship--unlocked' : ''}`}>
      <p className="freeship-label">
        {unlocked ? (
          <><Check size={16} strokeWidth={1.8} /> {zh ? '已享免运费' : 'You\u2019ve unlocked free shipping!'}</>
        ) : (
          <><Truck size={16} strokeWidth={1.6} /> {zh ? '再买' : 'You\u2019re'} <strong>${remaining.toFixed(2)}</strong> {zh ? '即可免运费' : 'away from free shipping'}</>
        )}
      </p>
      <div className="freeship-track">
        <div className="freeship-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
