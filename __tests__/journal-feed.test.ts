// @vitest-environment node
import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { blogPhotos } from '@/lib/blog-photos'
import { buildJournalRss } from '@/lib/journal-feed'
import { blogPosts } from '@/lib/static-data'

const SITE = 'https://pawllpet.com'

describe('Journal RSS', () => {
  const xml = buildJournalRss({ siteUrl: SITE, posts: blogPosts })

  it('lists every guide once, newest first, on our own domain', () => {
    const links = [...xml.matchAll(/<item>[\s\S]*?<link>([^<]+)<\/link>/g)].map((m) => m[1])
    expect(links).toHaveLength(blogPosts.length)
    for (const link of links) expect(link.startsWith(`${SITE}/blog/`)).toBe(true)
    const dates = [...xml.matchAll(/<pubDate>([^<]+)</g)].map((m) => Date.parse(m[1]))
    expect(dates).toEqual([...dates].sort((a, b) => b - a))
  })

  it('escapes text so an ampersand cannot break the feed', () => {
    const out = buildJournalRss({
      siteUrl: SITE,
      posts: [{ slug: 'a', title: 'Rubber, Rope & Plush', excerpt: '<b>', date: '2026-12-27' }],
    })
    expect(out).toContain('<title>Rubber, Rope &amp; Plush</title>')
    expect(out).toContain('<description>&lt;b&gt;</description>')
    expect(out).not.toContain('<enclosure')
  })
})

describe('Pin photos', () => {
  it('exist for every guide', () => {
    for (const post of blogPosts) {
      const photo = blogPhotos[post.slug]?.src
      expect(photo, `no Pin photo for ${post.slug}`).toBeDefined()
      expect(fs.existsSync(path.join(process.cwd(), 'public', photo)), photo).toBe(true)
    }
  })

  it('belong to guides that exist', () => {
    const slugs = new Set(blogPosts.map((p) => p.slug))
    for (const slug of Object.keys(blogPhotos)) expect(slugs.has(slug), slug).toBe(true)
  })
})
