import { describe, it, expect } from 'vitest'
import * as fs from 'fs'
import * as path from 'path'
import { FREE_STANDARD_THRESHOLD } from '@/lib/shipping-rates'
import { blogPosts } from '@/lib/static-data'
import { getArticle } from '@/lib/blog-content'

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

  it('the old waste bags URL redirects (301) to the renamed product', async () => {
    const config = require('../next.config.js') as { redirects: () => Promise<Record<string, unknown>[]> }
    const redirects = await config.redirects()
    expect(redirects).toContainEqual({
      source: '/products/biodegradable-waste-bags',
      destination: '/products/dog-waste-bags',
      statusCode: 301,
    })
  })
})

// ═══════════════════════════════════════════════════════════
// Environmental claims. The waste bags are HDPE and were sold as
// "biodegradable"; the about page promised "sustainably sourced
// materials" and "eco-conscious packaging" with nothing behind it.
// Copy may name a material; it may not make a general green claim.
// ═══════════════════════════════════════════════════════════

/** Every .ts/.tsx file under a directory, as paths relative to the repo root. */
function sourceFiles(dir: string): string[] {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const rel = `${dir}/${entry.name}`
    if (entry.isDirectory()) return sourceFiles(rel)
    return /\.tsx?$/.test(entry.name) ? [rel] : []
  })
}

describe('environmental claims', () => {
  const about = read('app/about/page.tsx')

  it('the about page makes no general environmental claim', () => {
    const retired = [
      /eco-?friendly/i,
      /eco-?conscious/i,
      /sustainab/i,
      /biodegradable/i,
      /costing the Earth/i,
      /environmental impact/i,
      /\bplanet\b/i,
      /环保/,
      /可持续/,
      /地球/,
    ]
    retired.forEach((pattern) => expect(about).not.toMatch(pattern))
  })

  it('the about page names the materials it can stand behind instead', () => {
    expect(about).toMatch(/natural wool/)
    expect(about).toMatch(/bamboo handle/)
    expect(about).toMatch(/natural catnip/)
    expect(about).toMatch(/1% of every order/)
  })

  it('no storefront source file calls anything biodegradable, degradable or compostable', () => {
    const offenders = ['app', 'components', 'lib']
      .flatMap(sourceFiles)
      .filter((file) => /biodegradable|\bdegradable|compostable/i.test(read(file)))
    expect(offenders).toEqual([])
  })

  it('the "Eco love" tagline is retired everywhere in the storefront source', () => {
    const offenders = ['app', 'components', 'lib']
      .flatMap(sourceFiles)
      .filter((file) => /eco love|eco-?friendly|生态之爱/i.test(read(file)))
    expect(offenders).toEqual([])
    expect(about).toMatch(/Love for every paw\./)
  })

  it('the hero banner that had the old tagline lettered into it is gone', () => {
    // public/banner-eco-love.jpg carried "Eco love for every paw" in the artwork
    // itself, where no source-code check can see it.
    expect(fs.existsSync(path.join(root, 'public/banner-eco-love.jpg'))).toBe(false)
    // The headline is real text now, so the checks above cover it.
    expect(read('components/Hero.tsx')).toMatch(/Love for every paw\./)
  })
})

// ═══════════════════════════════════════════════════════════
// Testing and safety claims. Nothing on file shows that PawLL
// tests, certifies or inspects what it sells, yet the site said
// "rigorously tested ... non-toxic", "strict quality checks" and
// described an in-house vetting process in the Journal. Copy may
// give safe-use advice and name a material; it may not report a
// test, a certification or an inspection that did not happen.
// ═══════════════════════════════════════════════════════════

describe('testing and safety claims', () => {
  const storefront = ['app', 'components', 'lib'].flatMap(sourceFiles)

  it('no storefront source file reports testing, inspection or non-toxicity', () => {
    const retired = [
      /non-?toxic/i,
      /rigorously tested/i,
      /strict quality checks/i,
      /quality guarantee/i,
      /严格测试/,
      /严格质检/,
      /品质保证/,
      /无毒/,
    ]
    const offenders = storefront.filter((file) => {
      const text = read(file)
      return retired.some((pattern) => pattern.test(text))
    })
    expect(offenders).toEqual([])
  })

  it('the about page "Safety First" card gives safe-use advice, not a test result', () => {
    const about = read('app/about/page.tsx')
    expect(about).toMatch(/replace a toy once it shows wear/)
    expect(about).toMatch(/玩具有磨损就及时更换/)
    // 16 of the 17 live products list a material, so the copy says "most".
    expect(about).toMatch(/Most product pages name the material/)
    expect(about).not.toMatch(/(every|each|all) product pages? (name|list)/i)
  })

  it('page descriptions do not say PawLL tests or makes its products', () => {
    expect(read('app/product-safety/layout.tsx')).not.toMatch(/\btests\b/i)
    expect(read('app/about/layout.tsx')).not.toMatch(/pet-safe|\bmaking\b/i)
  })

  it('the FAQ does not promise a material on every product page', () => {
    const faq = read('app/faq/page.tsx')
    expect(faq).toMatch(/Most product pages list the material/)
    expect(faq).not.toMatch(/what each product is made of/)
    expect(faq).not.toMatch(/每个商品页面都会列出所用材质/)
  })
})

describe('the Journal article on materials is a buyer checklist, not a vetting process', () => {
  it('is no longer titled or excerpted as something PawLL does in-house', () => {
    const post = blogPosts.find((p) => p.slug === 'choosing-safe-materials')
    expect(post?.title).toBe('How to Check a Pet Toy’s Materials')
    expect(`${post?.title} ${post?.excerpt}`).not.toMatch(/\bwe (vet|run|test|approve|reject)\b/i)
    expect(read('app/faq/page.tsx')).not.toMatch(/How We Vet/)
  })

  it('does not say PawLL approves, rejects, tests or checks products', () => {
    const article = getArticle('choosing-safe-materials')
    expect(article).toBeDefined()
    const text = [
      ...(article?.intro ?? []),
      ...(article?.sections ?? []).flatMap((s) => [s.heading, ...s.paragraphs, ...(s.list ?? [])]),
      article?.cta.text ?? '',
    ].join('\n')
    expect(text).not.toMatch(/\bwe (also )?(approve|accept|reject|test|check|confirm|vet)\b/i)
    expect(text).not.toMatch(/before (any|a) (product|plush)[^.]*(earns|passes)/i)
    expect(text).not.toMatch(/safety standards/i)
    // What it may say about our own catalog is limited to what the pages show.
    expect(text).toMatch(/Most of our own product pages name the material/)
  })
})

describe('checkout free-shipping nudge', () => {
  it('uses the shared threshold instead of a hard-coded amount', () => {
    const checkout = read('app/checkout/page.tsx')
    expect(checkout).toMatch(/subtotal < FREE_STANDARD_THRESHOLD/)
    expect(checkout).toMatch(/FREE_STANDARD_THRESHOLD - subtotal/)
    expect(checkout).not.toMatch(/subtotal\s*<\s*\d/)
    expect(checkout).not.toMatch(/\(\s*\d+\s*-\s*subtotal\s*\)/)
  })
})

// ═══════════════════════════════════════════════════════════
// Where PawLL is. The owner does not want the shop presented as
// being from Virginia. The rescue PawLL works with is in Fairfax
// and the governing-law clause names the state; both may stay.
// ═══════════════════════════════════════════════════════════
describe('location', () => {
  it('no page, description or email says where PawLL is based or ships from', () => {
    const infrastructure = /app[\\/]admin|shippo-client|shipping-rates|tax-rates|StateSelect/
    const offenders = ['app', 'components', 'lib']
      .flatMap(sourceFiles)
      .filter((file) => !infrastructure.test(file))
      .flatMap((file) => read(file).split('\n').map((line) => ({ file, line })))
      .filter(({ line }) => /Virginia|Arlington|弗吉尼亚|阿灵顿/.test(line))
      .filter(({ line }) => !/Homeward Trails|governed by|管辖/.test(line))
      .map(({ file }) => file)
    expect(offenders).toEqual([])
  })
})
