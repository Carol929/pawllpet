'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useLocale } from '@/lib/i18n'

export default function NotFound() {
  const router = useRouter()
  const { locale } = useLocale()
  const zh = locale === 'zh'
  const [q, setQ] = useState('')

  const links = [
    { href: '/', label: zh ? '首页' : 'Home' },
    { href: '/shop', label: zh ? '全部商品' : 'Shop All' },
    { href: '/new-arrivals', label: zh ? '新品' : 'New Arrivals' },
    { href: '/best-sellers', label: zh ? '热销' : 'Best Sellers' },
    { href: '/pet-quiz', label: zh ? '宠物问卷' : 'Pet Quiz' },
  ]

  function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (q.trim()) router.push(`/search?q=${encodeURIComponent(q.trim())}`)
  }

  return (
    <main className="container nf">
      <div className="nf-img">
        <Image src="/lifestyle/rope-ball.jpg" alt={zh ? '叼着绳球跑开的狗狗' : 'Dog running off with a rope ball'} fill priority sizes="(max-width: 900px) 100vw, 45vw" style={{ objectPosition: '50% 40%' }} />
      </div>
      <div className="nf-text">
        <h1>{zh ? '这一页跑丢了' : 'This page ran off'}</h1>
        <p>{zh ? '链接可能已经失效，或者地址输错了。可以搜索一下，或从下面的分类开始。' : 'The link may be old, or the address mistyped. Try a search, or start from one of these.'}</p>
        <form className="nf-search" onSubmit={onSubmit} role="search">
          <input
            className="field"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={zh ? '搜索玩具、窝、牵引绳…' : 'Search toys, beds, leashes…'}
            aria-label={zh ? '搜索商品' : 'Search products'}
          />
          <button type="submit" className="btn-primary">{zh ? '搜索' : 'Search'}</button>
        </form>
        <div className="chips">
          {links.map((l) => <Link key={l.href} href={l.href} className="chip">{l.label}</Link>)}
        </div>
      </div>
    </main>
  )
}
