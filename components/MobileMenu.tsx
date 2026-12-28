'use client'

import * as Dialog from '@radix-ui/react-dialog'
import Image from 'next/image'
import Link from 'next/link'
import { X } from 'lucide-react'
import { useLocale } from '@/lib/i18n'
import { useAuth } from '@/lib/auth-context'
import { megaMenus, navLinks } from '@/lib/navigation'
import { LANGUAGES } from '@/components/Header'

export function MobileMenu({ open, onOpenChange, onLogout }: { open: boolean; onOpenChange: (open: boolean) => void; onLogout: () => void }) {
  const { locale, setLocale, t } = useLocale()
  const { user, loading } = useAuth()
  const zh = locale === 'zh'
  const close = () => onOpenChange(false)

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="mobile-menu" aria-describedby={undefined}>
          <div className="mobile-menu-head">
            <Dialog.Title className="sr-only">{zh ? '菜单' : 'Menu'}</Dialog.Title>
            <Image src="/brand/pawll-cocoa.svg" alt="PawLL" width={1195} height={380} />
            <Dialog.Close className="icon-btn" aria-label={t('header', 'closeMenu')}><X size={22} strokeWidth={1.6} /></Dialog.Close>
          </div>

          <div className="mobile-menu-body">
            <div className="mobile-pets">
              {megaMenus.map((m) => (
                <Link key={m.key} href={m.href} className="mobile-pet" onClick={close}>
                  <Image src={m.feature.image} alt="" fill sizes="45vw" />
                  <span>{zh ? m.zh : m.en}</span>
                </Link>
              ))}
            </div>

            {megaMenus.map((m) => (
              <details key={m.key} className="mobile-group">
                <summary>{zh ? `选购${m.zh}商品` : `Shop ${m.en}`}</summary>
                <ul>
                  {m.shop.map((l) => <li key={l.href}><Link href={l.href} onClick={close}>{zh ? l.zh : l.en}</Link></li>)}
                </ul>
              </details>
            ))}

            <nav className="mobile-links" aria-label={zh ? '主导航' : 'Main'}>
              {navLinks.map((l) => <Link key={l.href} href={l.href} onClick={close}>{zh ? l.zh : l.en}</Link>)}
              <Link href="/collections/gifts-under-15" onClick={close}>{zh ? '$15 以下的礼物' : 'Gifts Under $15'}</Link>
              <Link href="/pet-quiz" onClick={close}>{zh ? '宠物问卷' : 'Pet Quiz'}</Link>
            </nav>

            <div className="mobile-account">
              {!loading && !user && (
                <>
                  <Link href="/auth?tab=login" className="btn-primary" onClick={close}>{t('header', 'logIn')}</Link>
                  <Link href="/auth?tab=signup" className="btn-secondary" onClick={close}>{t('header', 'signUp')}</Link>
                </>
              )}
              {user && (
                <>
                  <Link href="/account" className="btn-secondary" onClick={close}>{t('userMenu', 'myAccount')}</Link>
                  <button type="button" className="btn-secondary" onClick={() => { close(); onLogout() }}>{t('userMenu', 'logOut')}</button>
                </>
              )}
            </div>

            <div className="mobile-minor">
              <Link href="/wishlist" onClick={close}>{zh ? '心愿单' : 'Wishlist'}</Link>
              <Link href="/track-order" onClick={close}>{zh ? '订单追踪' : 'Track an order'}</Link>
              <Link href="/help-center" onClick={close}>{zh ? '帮助中心' : 'Help'}</Link>
              <span className="mobile-lang" role="group" aria-label={zh ? '语言' : 'Language'}>
                {LANGUAGES.map(([code, , name]) => (
                  <button key={code} type="button" aria-pressed={locale === code} onClick={() => setLocale(code)}>{name}</button>
                ))}
              </span>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
