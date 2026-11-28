import { describe, it, expect } from 'vitest'
import { blogPosts } from '@/lib/static-data'
import { blogArticles } from '@/lib/blog-content'
import { HOLIDAY_NOTICE, HOLIDAY_ORDER_BY, holidayShippingNotice } from '@/lib/holiday'

describe('Journal: listing and article bodies stay in sync', () => {
  it('every listed post has an article body with the same date', () => {
    for (const post of blogPosts) {
      const article = blogArticles.find(a => a.slug === post.slug)
      expect(article, `missing article body for ${post.slug}`).toBeDefined()
      expect(article?.date).toBe(post.date)
    }
  })

  it('every article body is listed', () => {
    const listed = new Set(blogPosts.map(p => p.slug))
    for (const article of blogArticles) expect(listed.has(article.slug), `unlisted article ${article.slug}`).toBe(true)
  })

  it('titles fit a search result line once " | PawLL Pet" is appended', () => {
    for (const post of blogPosts) expect(`${post.title} | PawLL Pet`.length, post.title).toBeLessThanOrEqual(65)
  })

  it('excerpts work as meta descriptions', () => {
    for (const post of blogPosts) {
      expect(post.excerpt.length, post.slug).toBeGreaterThanOrEqual(70)
      expect(post.excerpt.length, post.slug).toBeLessThanOrEqual(160)
    }
  })
})

describe('Journal: in-article links', () => {
  const links = blogArticles.flatMap(a => [
    { slug: a.slug, ...a.cta, label: a.cta.text },
    ...a.sections.flatMap(s => (s.shop ?? []).map(l => ({ slug: a.slug, ...l }))),
  ])

  it('are internal paths with a label', () => {
    for (const link of links) {
      expect(link.label.trim().length, `${link.slug}: empty label`).toBeGreaterThan(0)
      expect(link.href, `${link.slug}: ${link.href}`).toMatch(/^\/[a-z0-9-]+(\/[a-z0-9-]+)?(\?[a-z]+=[a-z-]+)?$/)
    }
  })

  it('point at Journal articles that exist', () => {
    const slugs = new Set(blogPosts.map(p => p.slug))
    for (const link of links.filter(l => l.href.startsWith('/blog/'))) {
      expect(slugs.has(link.href.slice('/blog/'.length)), `${link.slug} links to ${link.href}`).toBe(true)
    }
  })

  it('do not repeat within a section', () => {
    for (const article of blogArticles) {
      for (const section of article.sections) {
        const hrefs = (section.shop ?? []).map(l => l.href)
        expect(new Set(hrefs).size, `${article.slug} / ${section.heading}`).toBe(hrefs.length)
      }
    }
  })
})

describe('holidayShippingNotice', () => {
  it('shows the order-by notice before the cutoff', () => {
    expect(holidayShippingNotice(new Date('2026-11-28T12:00:00Z'))).toBe(HOLIDAY_NOTICE)
    expect(holidayShippingNotice(new Date(HOLIDAY_ORDER_BY.getTime() - 1))).toBe(HOLIDAY_NOTICE)
  })

  it('retires itself at the end of December 14 (US Eastern)', () => {
    expect(holidayShippingNotice(HOLIDAY_ORDER_BY)).toBeNull()
    expect(holidayShippingNotice(new Date('2026-12-15T05:00:01Z'))).toBeNull()
    expect(holidayShippingNotice(new Date('2027-01-02T00:00:00Z'))).toBeNull()
  })

  it('names the same day the cutoff encodes', () => {
    // 04:59 UTC on Dec 15 is still 23:59 on Dec 14 in US Eastern time.
    expect(HOLIDAY_ORDER_BY.toISOString()).toBe('2026-12-15T05:00:00.000Z')
    expect(HOLIDAY_NOTICE).toContain('Dec 14')
  })
})
