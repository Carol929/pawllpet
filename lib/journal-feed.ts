// RSS 2.0 feed of the Journal. Feed readers use it, and Pinterest can turn it
// into Pins automatically (Settings > Bulk create Pins > Auto-publish) once the
// site is claimed there: each new guide becomes a Pin that links back here.
// Pinterest needs RSS 2.0 (not Atom), links on the claimed domain, and an image.

interface FeedPost {
  slug: string
  title: string
  excerpt: string
  date: string
}

/** Photo behind each guide's Pin. A guide without one gets no image in the feed. */
export const journalPhotos: Record<string, string> = {
  'building-a-pet-routine': 'shock-leash.jpg',
  'choosing-safe-materials': 'rope-ball.jpg',
  'cat-enrichment-playbook': 'calming-bed.jpg',
  'holiday-gift-guide-for-dogs-and-cats': 'wool-balls.jpg',
  'how-to-choose-a-dog-leash': 'slip-lead.jpg',
  'how-to-measure-a-dog-collar': 'dog-collar.jpg',
  'catnip-vs-silver-vine': 'jingle-fish.jpg',
  'cat-cave-or-open-bed': 'felt-cave.jpg',
  'how-to-use-a-slip-lead': 'slip-lead.jpg',
  'bungee-dog-leash-pros-and-cons': 'shock-leash.jpg',
  'how-long-to-play-with-your-cat': 'jingle-fish.jpg',
  'how-to-tire-out-a-dog-indoors': 'bed-spaniel.jpg',
  'how-to-clean-dog-toys': 'wool-balls.jpg',
  'how-to-teach-a-dog-to-fetch': 'rope-ball.jpg',
  'how-to-wash-a-dog-collar-and-leash': 'velvet-collar.jpg',
}

const escapeXml = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')

export function buildJournalRss(args: { siteUrl: string; posts: FeedPost[] }): string {
  const { siteUrl } = args
  const posts = [...args.posts].sort((a, b) => b.date.localeCompare(a.date))
  const items = posts.map((post) => {
    const url = `${siteUrl}/blog/${post.slug}`
    const pin = `${url}/pin.png`
    // `length` is required on <enclosure>; 0 is the accepted "unknown".
    const image = journalPhotos[post.slug]
      ? `
      <enclosure url="${escapeXml(pin)}" length="0" type="image/png"/>
      <media:content url="${escapeXml(pin)}" medium="image" type="image/png" width="1000" height="1500"/>`
      : ''
    return `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${escapeXml(url)}</link>
      <guid isPermaLink="true">${escapeXml(url)}</guid>
      <description>${escapeXml(post.excerpt)}</description>
      <pubDate>${new Date(`${post.date}T12:00:00Z`).toUTCString()}</pubDate>${image}
    </item>`
  })

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>PawLL Journal</title>
    <link>${siteUrl}/blog</link>
    <atom:link href="${siteUrl}/blog/rss.xml" rel="self" type="application/rss+xml"/>
    <description>Practical guides for living well with dogs and cats.</description>
    <language>en-us</language>
${items.join('\n')}
  </channel>
</rss>
`
}
