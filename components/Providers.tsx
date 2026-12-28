'use client'

import dynamic from 'next/dynamic'
import { SessionProvider } from 'next-auth/react'
import { LocaleProvider } from '@/lib/i18n'
import { AuthProvider } from '@/lib/auth-context'
import { CartProvider } from '@/lib/cart-context'
import { WishlistProvider } from '@/lib/wishlist-context'
import { ScrollToTop } from '@/components/ScrollToTop'
import { CartDrawer } from '@/components/CartDrawer'

const CookieConsent = dynamic(() => import('@/components/CookieConsent').then(m => m.CookieConsent), { ssr: false })
const Toaster = dynamic(() => import('sonner').then(m => m.Toaster), { ssr: false })
const BackToTop = dynamic(() => import('@/components/BackToTop').then(m => m.BackToTop), { ssr: false })

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <LocaleProvider>
        <AuthProvider>
          <CartProvider>
            <WishlistProvider>
              <ScrollToTop />
              {/* Newsletter promo popup disabled — no active promotion. Re-add
                  <NewsletterPopup /> here and update OFFER_EXPIRES when a promo runs. */}
              <CookieConsent />
              <BackToTop />
              <CartDrawer />
              <Toaster position="bottom-center" toastOptions={{ className: 'toast' }} />
              {children}
            </WishlistProvider>
          </CartProvider>
        </AuthProvider>
      </LocaleProvider>
    </SessionProvider>
  )
}
