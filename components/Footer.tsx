'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { toast } from 'sonner'
import { useLocale } from '@/lib/i18n'
import { collections } from '@/lib/collections'
import { resetCookieConsent, saveCookieConsent } from '@/components/CookieConsent'

function InstagramIcon() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/></svg>
}

function TikTokIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 00-.79-.05A6.34 6.34 0 003.15 15.2a6.34 6.34 0 0010.86 4.48v-7.1a8.16 8.16 0 005.58 2.19v-3.45a4.85 4.85 0 01-3.77-1.87 4.83 4.83 0 003.77-2.76z"/></svg>
}

function PinterestIcon() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M12.017 0C5.396 0 .029 5.367.029 11.987c0 5.079 3.158 9.417 7.618 11.162-.105-.949-.199-2.403.041-3.439.219-.937 1.406-5.957 1.406-5.957s-.359-.72-.359-1.781c0-1.663.967-2.911 2.168-2.911 1.024 0 1.518.769 1.518 1.688 0 1.029-.653 2.567-.992 3.992-.285 1.193.6 2.165 1.775 2.165 2.128 0 3.768-2.245 3.768-5.487 0-2.861-2.063-4.869-5.008-4.869-3.41 0-5.409 2.562-5.409 5.199 0 1.033.394 2.143.889 2.741.099.12.112.225.085.345-.09.375-.293 1.199-.334 1.363-.053.225-.172.271-.401.165-1.495-.69-2.433-2.878-2.433-4.646 0-3.776 2.748-7.252 7.92-7.252 4.158 0 7.392 2.967 7.392 6.923 0 4.135-2.607 7.462-6.233 7.462-1.214 0-2.354-.629-2.758-1.379l-.749 2.848c-.269 1.045-1.004 2.352-1.498 3.146 1.123.345 2.306.535 3.55.535 6.607 0 11.985-5.365 11.985-11.987C23.97 5.39 18.592.026 11.985.026L12.017 0z"/></svg>
}

export default function Footer() {
  const { locale } = useLocale()
  // English is the default for every locale except Chinese.
  const en = locale !== 'zh'
  const [email, setEmail] = useState('')
  const [subscribed, setSubscribed] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [failed, setFailed] = useState(false)

  async function handleSubscribe(e: React.FormEvent) {
    e.preventDefault()
    if (!email || submitting) return
    setSubmitting(true)
    setFailed(false)
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      })
      if (res.ok) {
        setSubscribed(true)
        setEmail('')
      } else {
        setFailed(true)
      }
    } catch {
      // leave the form in place so the user can retry
      setFailed(true)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-top">
          <div className="footer-news">
            <h2>{en ? 'Join the pack' : '加入我们'}</h2>
            <p>{en ? 'New arrivals and offers, straight to your inbox.' : '新品和优惠消息，直接发到你的邮箱。'}</p>
            {subscribed ? (
              <p className="footer-subscribed" role="status">{en ? 'Thanks for subscribing!' : '感谢订阅！'}</p>
            ) : (
              <form className="footer-form" onSubmit={handleSubscribe}>
                <label htmlFor="footer-email" className="sr-only">{en ? 'Email address' : '邮箱地址'}</label>
                <input id="footer-email" type="email" autoComplete="email" placeholder={en ? 'Your email address' : '输入邮箱地址'} value={email} onChange={e => setEmail(e.target.value)} required />
                <button type="submit" disabled={submitting}>{submitting ? (en ? 'Signing up…' : '订阅中…') : (en ? 'Sign me up' : '订阅')}</button>
              </form>
            )}
            {failed && <p className="footer-failed" role="alert">{en ? 'That didn’t go through. Please try again.' : '没有提交成功，请再试一次。'}</p>}
          </div>

          <nav className="footer-cols" aria-label={en ? 'Footer' : '页脚导航'}>
            <div className="footer-col">
              <h3>{en ? 'Shop' : '选购'}</h3>
              <Link href="/shop">{en ? 'Shop All' : '全部商品'}</Link>
              <Link href="/new-arrivals">{en ? 'New Arrivals' : '新品'}</Link>
              <Link href="/best-sellers">{en ? 'Best Sellers' : '热销商品'}</Link>
              {/* Category landing pages (lib/collections.ts) */}
              {collections.map(c => (
                <Link key={c.slug} href={`/collections/${c.slug}`}>{en ? c.navLabel : c.navLabelZh}</Link>
              ))}
              <Link href="/shop-by-pet">{en ? 'Shop by Pet' : '按宠物购物'}</Link>
              <Link href="/shop-by-need">{en ? 'Shop by Need' : '按需求购物'}</Link>
            </div>

            <div className="footer-col">
              <h3>{en ? 'Help' : '帮助'}</h3>
              <Link href="/help-center">{en ? 'Help Center' : '帮助中心'}</Link>
              <Link href="/track-order">{en ? 'Track Your Order' : '订单追踪'}</Link>
              <Link href="/shipping-policy">{en ? 'Shipping' : '配送信息'}</Link>
              <Link href="/exchange-policy">{en ? 'Exchanges' : '换货政策'}</Link>
              <Link href="/returns-policy">{en ? 'Returns' : '退货政策'}</Link>
              <Link href="/faq">FAQ</Link>
              <Link href="/product-safety">{en ? 'Product Safety' : '产品安全'}</Link>
            </div>

            <div className="footer-col">
              <h3>PawLL</h3>
              <Link href="/about">{en ? 'Our Story' : '品牌故事'}</Link>
              <Link href="/giving">{en ? 'Giving Back' : '公益捐赠'}</Link>
              <Link href="/blog">{en ? 'Journal' : '博客'}</Link>
              <Link href="/pet-quiz">{en ? 'Pet Quiz' : '宠物问卷'}</Link>
              <Link href="/contact">{en ? 'Contact Us' : '联系我们'}</Link>
            </div>
          </nav>
        </div>

        <div className="footer-brand">
          <span className="footer-logo"><Image src="/brand/pawll-logo.png" alt="PawLL" width={74} height={74} /></span>
          <p>Love for every paw.</p>
          <div className="footer-social">
            <a href="https://www.instagram.com/pawllpet" target="_blank" rel="noreferrer" aria-label="Instagram"><InstagramIcon /></a>
            <a href="https://www.tiktok.com/@pawllpet" target="_blank" rel="noreferrer" aria-label="TikTok"><TikTokIcon /></a>
            <a href="https://www.pinterest.com/pawllpet/" target="_blank" rel="noreferrer" aria-label="Pinterest"><PinterestIcon /></a>
          </div>
        </div>

        <div className="footer-legal">
          <p>&copy; {new Date().getFullYear()} PawLL Pet. {en ? 'All rights reserved.' : '保留所有权利。'}</p>
          <div>
            <Link href="/privacy-policy">{en ? 'Privacy' : '隐私政策'}</Link>
            <Link href="/terms-conditions">{en ? 'Terms' : '服务条款'}</Link>
            <Link href="/cookie-policy">{en ? 'Cookies' : 'Cookie 政策'}</Link>
            <Link href="/accessibility">{en ? 'Accessibility' : '无障碍声明'}</Link>
            <button type="button" onClick={resetCookieConsent}>{en ? 'Cookie Preferences' : 'Cookie 设置'}</button>
            <button
              type="button"
              onClick={() => {
                saveCookieConsent({ essential: true, analytics: false, marketing: false })
                toast(en ? 'Saved. We will not sell or share your personal information.' : '已保存。我们不会出售或分享您的个人信息。')
              }}
            >
              {en ? 'Do Not Sell My Info' : '请勿出售我的信息'}
            </button>
          </div>
        </div>
      </div>
    </footer>
  )
}
