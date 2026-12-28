'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useLocale } from '@/lib/i18n'

const STORAGE_KEY = 'pawll-cookie-consent'

interface CookiePrefs {
  essential: boolean
  analytics: boolean
  marketing: boolean
}

const ESSENTIAL_ONLY: CookiePrefs = { essential: true, analytics: false, marketing: false }

export function saveCookieConsent(prefs: CookiePrefs) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs))
  // Same-tab listeners (e.g. Analytics) don't get 'storage' events — tell
  // them directly so consent applies without a reload.
  window.dispatchEvent(new Event('pawll-consent-changed'))
}

/** Re-open cookie preferences (called from the footer link). */
export function resetCookieConsent() {
  localStorage.removeItem(STORAGE_KEY)
  window.location.reload()
}

/** Small corner card, so it never covers the page it is asking about. */
export function CookieConsent() {
  const { locale } = useLocale()
  const zh = locale === 'zh'
  const [show, setShow] = useState(false)
  const [showPrefs, setShowPrefs] = useState(false)
  const [prefs, setPrefs] = useState<CookiePrefs>(ESSENTIAL_ONLY)

  useEffect(() => {
    if (!localStorage.getItem(STORAGE_KEY)) {
      const timer = setTimeout(() => setShow(true), 1500)
      return () => clearTimeout(timer)
    }
  }, [])

  function save(p: CookiePrefs) {
    saveCookieConsent(p)
    setShow(false)
  }

  if (!show) return null

  return (
    <div className="cookie-card" role="region" aria-label={zh ? 'Cookie 设置' : 'Cookie preferences'}>
      <p>
        {zh ? '必需的 Cookie 用来保持登录和购物袋。要不要允许统计和营销 Cookie，由你决定。' : 'Essential cookies keep your login and bag working. Analytics and marketing cookies are up to you.'}
        {' '}<Link href="/privacy-policy">{zh ? '隐私政策' : 'Privacy policy'}</Link>
      </p>

      {showPrefs && (
        <div className="cookie-prefs">
          <label>
            <span>{zh ? '必需（登录、购物袋、语言）' : 'Essential (login, bag, language)'}</span>
            <input type="checkbox" checked disabled />
          </label>
          <label>
            <span>{zh ? '统计（了解网站怎么被使用）' : 'Analytics (how the site is used)'}</span>
            <input type="checkbox" checked={prefs.analytics} onChange={e => setPrefs({ ...prefs, analytics: e.target.checked })} />
          </label>
          <label>
            <span>{zh ? '营销（相关广告和活动效果）' : 'Marketing (relevant ads, campaign results)'}</span>
            <input type="checkbox" checked={prefs.marketing} onChange={e => setPrefs({ ...prefs, marketing: e.target.checked })} />
          </label>
        </div>
      )}

      <div className="cookie-actions">
        {showPrefs ? (
          <>
            <button type="button" className="cookie-btn" onClick={() => save(prefs)}>{zh ? '保存' : 'Save'}</button>
            <button type="button" className="cookie-btn cookie-btn--quiet" onClick={() => setShowPrefs(false)}>{zh ? '返回' : 'Back'}</button>
          </>
        ) : (
          <>
            {/* Same weight on purpose: declining is as easy as accepting. */}
            <button type="button" className="cookie-btn" onClick={() => save(ESSENTIAL_ONLY)}>{zh ? '仅必需' : 'Essential only'}</button>
            <button type="button" className="cookie-btn" onClick={() => save({ essential: true, analytics: true, marketing: true })}>{zh ? '全部接受' : 'Accept all'}</button>
            <button type="button" className="cookie-btn cookie-btn--quiet" onClick={() => setShowPrefs(true)}>{zh ? '自定义' : 'Choose'}</button>
          </>
        )}
      </div>
      <button type="button" className="cookie-dns" onClick={() => save(ESSENTIAL_ONLY)}>
        {zh ? '不要出售或分享我的个人信息' : 'Do not sell or share my personal information'}
      </button>
    </div>
  )
}
