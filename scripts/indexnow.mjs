// Tell IndexNow (Bing, and the engines that share its index) which URLs to
// crawl, instead of waiting for them to come back on their own schedule.
//
//   npm run indexnow            submit every URL in the live sitemap
//   npm run indexnow -- --dry   print what would be sent, send nothing
//
// The key is not a secret: IndexNow proves ownership by fetching
// https://pawllpet.com/<key>.txt, which is public/<key>.txt in this repo. Run
// this after a deploy that adds or changes pages (the key file has to be live
// first — the script checks).

import path from 'node:path'
import { fileURLToPath } from 'node:url'

const SITE = 'https://pawllpet.com'
export const INDEXNOW_KEY = 'd892571a7808311261523f8a7a60ee39'
const ENDPOINT = 'https://api.indexnow.org/indexnow'

/** Pull the <loc> URLs for this site out of a sitemap document. */
export function sitemapUrls(xml, site = SITE) {
  const urls = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1])
  return [...new Set(urls)].filter((u) => u === site || u.startsWith(`${site}/`))
}

async function main() {
  const dry = process.argv.includes('--dry')

  const keyRes = await fetch(`${SITE}/${INDEXNOW_KEY}.txt`)
  const keyBody = keyRes.ok ? (await keyRes.text()).trim() : ''
  if (keyBody !== INDEXNOW_KEY) {
    throw new Error(`key file is not live at ${SITE}/${INDEXNOW_KEY}.txt (HTTP ${keyRes.status}) — deploy first`)
  }

  const mapRes = await fetch(`${SITE}/sitemap.xml`)
  if (!mapRes.ok) throw new Error(`sitemap returned HTTP ${mapRes.status}`)
  const urlList = sitemapUrls(await mapRes.text())
  if (urlList.length === 0) throw new Error('sitemap has no URLs for this site')

  console.log(`${urlList.length} URLs from ${SITE}/sitemap.xml`)
  if (dry) {
    for (const u of urlList) console.log(`  ${u}`)
    console.log('dry run — nothing sent')
    return
  }

  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      host: new URL(SITE).host,
      key: INDEXNOW_KEY,
      keyLocation: `${SITE}/${INDEXNOW_KEY}.txt`,
      urlList,
    }),
  })
  // 200 = accepted, 202 = accepted, key validation pending.
  if (res.status !== 200 && res.status !== 202) {
    throw new Error(`IndexNow answered HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`)
  }
  console.log(`submitted — IndexNow answered HTTP ${res.status}`)
}

// Only run when executed directly, so the helpers can be imported by tests.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(`indexnow: ${err.message}`)
    process.exitCode = 1
  })
}
