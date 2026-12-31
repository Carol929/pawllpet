'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import dynamic from 'next/dynamic'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { ChevronDown, Heart, Menu, Search, ShoppingBag, User } from 'lucide-react'
import { useLocale } from '@/lib/i18n'
import { useAuth } from '@/lib/auth-context'
import { useCart } from '@/lib/cart-context'
import { useWishlist } from '@/lib/wishlist-context'
import { holidayShippingNotice } from '@/lib/holiday'
import { megaMenus, navLinks, type MegaMenu } from '@/lib/navigation'
import { activeSale, saleNotice } from '@/lib/sale'
import { HoverMenu } from '@/components/HoverMenu'

const SearchPanel = dynamic(() => import('@/components/SearchPanel').then((m) => m.SearchPanel), { ssr: false })
const MobileMenu = dynamic(() => import('@/components/MobileMenu').then((m) => m.MobileMenu), { ssr: false })

// The holiday and sale notices depend on today's date, so they are read on the client only
// (server snapshot = none). That keeps the server HTML and the first client
// render identical however the page was cached.
const subscribeNever = () => () => {}
const readHolidayNotice = () => holidayShippingNotice(new Date())
const noHolidayNotice = () => null
const readSale = () => activeSale()
const noSale = () => null

/** Only languages with real translations; the others in lib/i18n are partial. */
export const LANGUAGES = [['en', 'EN', 'English'], ['zh', '中', '中文']] as const

export default function Header() {
  const router = useRouter()
  const pathname = usePathname()
  const { locale, setLocale, t } = useLocale()
  const { user, logout } = useAuth()
  const { totalItems, setDrawerOpen } = useCart()
  const { wishlistIds } = useWishlist()
  const holidayNotice = useSyncExternalStore(subscribeNever, readHolidayNotice, noHolidayNotice)
  const sale = useSyncExternalStore(subscribeNever, readSale, noSale)
  const zh = locale === 'zh'

  const [scrolled, setScrolled] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [mega, setMega] = useState<string | null>(null)
  const megaTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    // Two thresholds so the header does not flicker when scrollY sits on one.
    const onScroll = () => setScrolled((prev) => (prev ? window.scrollY > 20 : window.scrollY > 60))
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const showMega = useCallback((key: string | null, delay = 0) => {
    if (megaTimer.current) clearTimeout(megaTimer.current)
    megaTimer.current = setTimeout(() => setMega(key), delay)
  }, [])
  useEffect(() => () => { if (megaTimer.current) clearTimeout(megaTimer.current) }, [])

  // Following a link closes whatever was open.
  useEffect(() => { setMega(null); setMenuOpen(false); setSearchOpen(false) }, [pathname])

  useEffect(() => {
    if (!mega) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMega(null) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [mega])

  function handleLogout() {
    // Don't clear the cart here: it's namespaced per user and should survive a
    // logout so it's still there next time this user signs in. The cart context
    // resets the in-memory view to empty when the user becomes null.
    logout()
    router.push('/')
    router.refresh()
  }

  const language = LANGUAGES.find(([code]) => code === locale)?.[1] ?? 'EN'
  const count = (n: number) => (n > 99 ? '99+' : n)

  return (
    <>
      {/* data-nosnippet: Google was quoting this bar as the description of our pages. */}
      <div className="promo-bar" data-nosnippet="" role="region" aria-label={zh ? '优惠信息' : 'Store promotions'}>
        <div className="container promo-inner">
          {holidayNotice && <span>{holidayNotice}</span>}
          {sale && <span>{saleNotice(sale, zh)}</span>}
          <span className="promo-wide">{t('header', 'topBanner')}</span>
          {/* The bar stays one line: the sale notice arrives after the page has
              rendered, and a second line would push everything down. */}
          <span className={sale ? 'promo-roomy' : 'promo-wide'}>{t('header', 'promoFirstOrder')}</span>
          {!sale && (
            <span className="promo-narrow">
              {zh ? '满 $35 免运费 · 首单满 $50 减 10%' : 'Free shipping over $35 · 10% off first orders of $50+'}
            </span>
          )}
        </div>
      </div>

      <header className={`site-header ${scrolled ? 'site-header--scrolled' : ''} ${mega ? 'site-header--open' : ''}`}>
        <div className="container header-inner">
          <button
            type="button"
            className="icon-btn header-burger"
            onClick={() => setMenuOpen(true)}
            aria-label={t('header', 'openMenu')}
            aria-expanded={menuOpen}
          >
            <Menu size={22} strokeWidth={1.6} />
          </button>

          <Link href="/" className="header-logo" aria-label={zh ? 'PawLL 首页' : 'PawLL home'}>
            <Image src="/brand/pawll-lockup.png" alt="PawLL" width={190} height={60} priority />
          </Link>

          <nav className="header-nav" aria-label={zh ? '主导航' : 'Main'}>
            {megaMenus.map((menu) => (
              <div
                key={menu.key}
                className="nav-item"
                onPointerEnter={(e) => { if (e.pointerType === 'mouse') showMega(menu.key, 90) }}
                onPointerLeave={(e) => { if (e.pointerType === 'mouse') showMega(null, 200) }}
                onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setMega((k) => (k === menu.key ? null : k)) }}
              >
                <Link href={menu.href} className={`nav-link ${mega === menu.key ? 'nav-link--open' : ''}`} onClick={() => setMega(null)}>
                  {zh ? menu.zh : menu.en}
                </Link>
                <button
                  type="button"
                  className="nav-caret"
                  aria-label={zh ? `展开${menu.zh}菜单` : `Open ${menu.en} menu`}
                  aria-expanded={mega === menu.key}
                  aria-controls={`mega-${menu.key}`}
                  onClick={() => setMega((k) => (k === menu.key ? null : menu.key))}
                >
                  <ChevronDown size={14} strokeWidth={1.8} />
                </button>
                {mega === menu.key && <MegaPanel menu={menu} zh={zh} onNavigate={() => setMega(null)} />}
              </div>
            ))}
            {navLinks.map((link) => (
              <Link key={link.href} href={link.href} className="nav-link" aria-current={pathname === link.href ? 'page' : undefined}>
                {zh ? link.zh : link.en}
              </Link>
            ))}
          </nav>

          <div className="header-actions">
            <HoverMenu
              label={zh ? '切换语言' : 'Change language'}
              className="header-lang"
              triggerClassName="icon-btn header-lang-btn"
              trigger={language}
            >
              {(close) => LANGUAGES.map(([code, , name]) => (
                <button
                  key={code}
                  type="button"
                  className="menu-item"
                  aria-pressed={locale === code}
                  onClick={() => { setLocale(code); close() }}
                >
                  {name}
                </button>
              ))}
            </HoverMenu>

            <button type="button" className="icon-btn" onClick={() => setSearchOpen(true)} aria-label={t('header', 'searchPlaceholder')}>
              <Search size={21} strokeWidth={1.6} />
            </button>

            <HoverMenu
              label={user ? t('userMenu', 'myAccount') : t('header', 'logIn')}
              className="header-account"
              trigger={user?.avatarUrl
                ? <img src={user.avatarUrl} alt="" className="header-avatar" referrerPolicy="no-referrer" />
                : <User size={21} strokeWidth={1.6} />}
            >
              {(close) => user ? (
                <>
                  <p className="menu-greeting">{zh ? `你好，${user.fullName.split(' ')[0]}` : `Hi, ${user.fullName.split(' ')[0]}`}</p>
                  <Link href="/account" className="menu-item" onClick={close}>{t('userMenu', 'myAccount')}</Link>
                  <Link href="/account#orders" className="menu-item" onClick={close}>{t('userMenu', 'orderHistory')}</Link>
                  <Link href="/account#settings" className="menu-item" onClick={close}>{t('userMenu', 'settings')}</Link>
                  <button type="button" className="menu-item menu-item--quiet" onClick={() => { close(); handleLogout() }}>{t('userMenu', 'logOut')}</button>
                </>
              ) : (
                <>
                  <Link href="/auth?tab=login" className="menu-item" onClick={close}>{t('header', 'logIn')}</Link>
                  <Link href="/auth?tab=signup" className="menu-item" onClick={close}>{zh ? '注册账户' : 'Create an account'}</Link>
                  <Link href="/track-order" className="menu-item menu-item--quiet" onClick={close}>{zh ? '订单追踪' : 'Track an order'}</Link>
                </>
              )}
            </HoverMenu>

            <Link href="/wishlist" className="icon-btn header-wishlist" aria-label={zh ? '心愿单' : 'Wishlist'}>
              <Heart size={21} strokeWidth={1.6} />
              {wishlistIds.size > 0 && <span className="count-badge">{count(wishlistIds.size)}</span>}
            </Link>

            <button type="button" className="icon-btn" onClick={() => setDrawerOpen(true)} aria-label={t('header', 'cartLabel')}>
              <ShoppingBag size={21} strokeWidth={1.6} />
              {/* Keyed so the pop animation replays each time the count changes. */}
              {totalItems > 0 && <span className="count-badge" key={totalItems}>{count(totalItems)}</span>}
            </button>
          </div>
        </div>
      </header>

      {searchOpen && <SearchPanel open onOpenChange={setSearchOpen} />}
      {menuOpen && <MobileMenu open onOpenChange={setMenuOpen} onLogout={handleLogout} />}
    </>
  )
}

function MegaPanel({ menu, zh, onNavigate }: { menu: MegaMenu; zh: boolean; onNavigate: () => void }) {
  return (
    <div className="mega" id={`mega-${menu.key}`}>
      <div className="container mega-inner">
        <div>
          <p className="mega-title">{zh ? `选购${menu.zh}商品` : `Shop ${menu.en}`}</p>
          <ul className="mega-list mega-list--shop">
            {menu.shop.map((l) => <li key={l.href}><Link href={l.href} onClick={onNavigate}>{zh ? l.zh : l.en}</Link></li>)}
          </ul>
        </div>
        <div>
          <p className="mega-title">{zh ? '发现更多' : 'Discover'}</p>
          <ul className="mega-list">
            {menu.discover.map((l) => <li key={l.href}><Link href={l.href} onClick={onNavigate}>{zh ? l.zh : l.en}</Link></li>)}
          </ul>
        </div>
        <Link href={menu.feature.href} className="mega-feature" onClick={onNavigate}>
          <span className="mega-feature-img">
            <Image src={menu.feature.image} alt={zh ? menu.feature.altZh : menu.feature.altEn} fill sizes="420px" />
          </span>
          <span className="mega-feature-text">{zh ? menu.feature.zh : menu.feature.en}</span>
        </Link>
      </div>
    </div>
  )
}
