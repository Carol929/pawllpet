import { describe, it, expect } from 'vitest'
import * as fs from 'fs'
import * as path from 'path'
import { FREE_STANDARD_THRESHOLD } from '@/lib/shipping-rates'

// ═══════════════════════════════════════════════════════════
// Customer-facing copy must agree with the code that decides
// shipping. These pages once said "$65", "$50" and "we ship to
// most countries" while checkout enforced $80 and US-only.
// ═══════════════════════════════════════════════════════════

const root = path.resolve(__dirname, '..')
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8')

const threshold = `$${FREE_STANDARD_THRESHOLD}`

describe('free-shipping threshold is quoted consistently', () => {
  const files = [
    'app/faq/page.tsx',
    'app/shipping-policy/page.tsx',
    'app/layout.tsx',
    'app/store-locator/page.tsx',
    'components/HomeSections.tsx',
    'lib/i18n.tsx',
  ]

  files.forEach((file) => {
    it(`${file} quotes ${threshold}`, () => {
      expect(read(file)).toContain(threshold)
    })
  })

  it('no page quotes a different free-shipping amount', () => {
    const stale = /(?:free[^.\n]{0,60}\$(\d+)|\$(\d+)[^.\n]{0,30}(?:free|免运费)|满\s*\$(\d+)\s*免)/gi
    for (const file of files) {
      for (const match of read(file).matchAll(stale)) {
        const amount = match[1] || match[2] || match[3]
        expect(`${file}: $${amount}`).toBe(`${file}: ${threshold}`)
      }
    }
  })
})

describe('shipping copy does not promise destinations we do not serve', () => {
  const pages = ['app/faq/page.tsx', 'app/shipping-policy/page.tsx']

  pages.forEach((file) => {
    it(`${file} does not claim international delivery`, () => {
      const text = read(file)
      expect(text).not.toMatch(/ship to most countries/i)
      expect(text).not.toMatch(/10-15 business days/)
      expect(text).toMatch(/contiguous United States/)
    })
  })
})

describe('retired pages', () => {
  it('/mystery-boxes permanently redirects to /bundles', async () => {
    // next.config.js is CommonJS, hence require()
    const config = require('../next.config.js') as { redirects: () => Promise<{ source: string; destination: string; permanent: boolean }[]> }
    const redirects = await config.redirects()
    expect(redirects).toContainEqual({ source: '/mystery-boxes', destination: '/bundles', permanent: true })
  })

  it('the mystery-boxes page files are gone', () => {
    expect(fs.existsSync(path.join(root, 'app/mystery-boxes/page.tsx'))).toBe(false)
  })

  it('the sitemap no longer lists pages that should not be indexed', () => {
    const sitemap = read('app/sitemap.ts')
    for (const route of ['/mystery-boxes', '/rewards', '/track-order']) {
      expect(sitemap).not.toContain(`'${route}'`)
    }
  })

  it('the store locator no longer renders developer placeholder text', () => {
    expect(read('app/store-locator/page.tsx')).not.toMatch(/production-ready route architecture/)
  })
})
