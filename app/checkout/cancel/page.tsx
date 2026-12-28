'use client'

import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useLocale } from '@/lib/i18n'

// Stored on the order as its cancellation reason.
const CHECKOUT_CANCEL_REASON = 'Checkout cancelled by customer'

function CancelContent() {
  const { locale } = useLocale()
  const searchParams = useSearchParams()
  const orderId = searchParams.get('orderId')
  const [cancelled, setCancelled] = useState(false)

  useEffect(() => {
    if (!orderId) return
    // Cancel the unpaid order right away instead of leaving it to Stripe's
    // 30-minute session expiry. The API requires a reason. onlyIfPending keeps a
    // reload of this page after the order was paid from asking to cancel it.
    fetch(`/api/orders/${orderId}/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: CHECKOUT_CANCEL_REASON, onlyIfPending: true }),
    })
      .then(r => r.json())
      .then(data => {
        if (data.status === 'cancelled') setCancelled(true)
      })
      .catch(() => {}) // Non-critical — webhook will also handle expiry
  }, [orderId])

  return (
    <div className="checkout-result">
      <h1>{locale === 'zh' ? '支付已取消' : 'Payment cancelled'}</h1>
      <p>{locale === 'zh' ? '订单没有完成。商品还在购物袋里。' : 'Your order was not completed. Everything is still in your bag.'}</p>
      {cancelled && orderId && (
        <p className="checkout-order-id">
          {locale === 'zh' ? `订单 #${orderId.slice(-8).toUpperCase()} 已取消` : `Order #${orderId.slice(-8).toUpperCase()} has been cancelled`}
        </p>
      )}
      <div className="checkout-result-actions">
        <Link href="/cart" className="btn-primary">{locale === 'zh' ? '返回购物袋' : 'Back to your bag'}</Link>
        <Link href="/shop" className="btn-secondary">{locale === 'zh' ? '继续购物' : 'Keep browsing'}</Link>
      </div>
    </div>
  )
}

export default function CheckoutCancel() {
  return (
    <main className="container page-stack">
      <Suspense fallback={<div className="checkout-result"><p>Loading...</p></div>}>
        <CancelContent />
      </Suspense>
    </main>
  )
}
