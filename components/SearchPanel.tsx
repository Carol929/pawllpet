'use client'

import { useEffect, useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, Search, X } from 'lucide-react'
import { useLocale } from '@/lib/i18n'
import { collections } from '@/lib/collections'
import { searchIdeas } from '@/lib/navigation'
import { cardName } from '@/lib/product-names'
import type { Product } from '@/lib/product-types'

const MAX_RESULTS = 6

/** Full-width search that drops from the top, with live product matches. */
export function SearchPanel({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter()
  const { locale, t } = useLocale()
  const zh = locale === 'zh'
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  // `for` says which text the results answer, so an old list is never shown
  // under new text as if it matched.
  const [result, setResult] = useState<{ for: string; items: Product[]; total: number } | null>(null)
  const term = query.trim()

  useEffect(() => {
    if (term.length < 2) { setResult(null); return }
    const controller = new AbortController()
    const timer = setTimeout(() => {
      fetch(`/api/products?search=${encodeURIComponent(term)}&pageSize=${MAX_RESULTS}`, { signal: controller.signal })
        .then((r) => r.json())
        .then((data) => {
          const items: Product[] = data.products || []
          setResult({ for: term, items: items.slice(0, MAX_RESULTS), total: data.total ?? items.length })
        })
        .catch(() => {})
    }, 220)
    return () => { clearTimeout(timer); controller.abort() }
  }, [term])

  const close = () => onOpenChange(false)

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!term) return
    router.push(`/search?q=${encodeURIComponent(term)}`)
    close()
  }

  const settled = result?.for === term
  const nothing = settled && result!.items.length === 0

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          className="search-panel"
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => { e.preventDefault(); input.current?.focus() }}
        >
          <Dialog.Title className="sr-only">{t('header', 'searchPlaceholder')}</Dialog.Title>
          <div className="container">
            <form className="search-form" role="search" onSubmit={submit}>
              <Search size={24} strokeWidth={1.5} aria-hidden="true" />
              <input
                ref={input}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={zh ? '想找什么？' : 'What are you looking for?'}
                aria-label={t('header', 'searchPlaceholder')}
                autoComplete="off"
                enterKeyHint="search"
              />
              <Dialog.Close className="icon-btn" aria-label={zh ? '关闭搜索' : 'Close search'}><X size={22} strokeWidth={1.6} /></Dialog.Close>
            </form>

            <div className="search-body" aria-live="polite">
              {result && result.items.length > 0 ? (
                <>
                  <ul className={`search-results ${settled ? '' : 'search-results--stale'}`}>
                    {result.items.map((p) => (
                      <li key={p.id}>
                        <Link href={`/products/${p.slug}`} className="search-result" onClick={close}>
                          <span className="search-result-img"><Image src={p.image} alt="" fill sizes="120px" /></span>
                          <span>
                            <span className="search-result-name">{cardName(p.name)}</span>
                            <span className="search-result-price">${p.price.toFixed(2)}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <Link href={`/search?q=${encodeURIComponent(term)}`} className="text-link" onClick={close}>
                    {zh ? `查看全部 ${result.total} 个结果` : `See all ${result.total} ${result.total === 1 ? 'result' : 'results'}`} <ArrowRight size={16} />
                  </Link>
                </>
              ) : (
                <>
                  {nothing && (
                    <p className="search-none">
                      {zh ? `没有找到“${term}”。换个词试试，或者从下面的分类开始。` : `Nothing matched “${term}”. Try another word, or start from a category below.`}
                    </p>
                  )}
                  <div className="search-start">
                    <div>
                      <p className="mega-title">{zh ? '试试搜索' : 'Try searching for'}</p>
                      <div className="chips">
                        {searchIdeas.map((i) => (
                          <button key={i.href} type="button" className="chip" onClick={() => { setQuery(i.en); input.current?.focus() }}>{i.en}</button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="mega-title">{zh ? '按系列选购' : 'Shop by collection'}</p>
                      <div className="chips">
                        {collections.map((c) => (
                          <Link key={c.slug} href={`/collections/${c.slug}`} className="chip" onClick={close}>{zh ? c.navLabelZh : c.navLabel}</Link>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
