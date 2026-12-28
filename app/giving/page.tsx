'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ExternalLink } from 'lucide-react'
import { useLocale } from '@/lib/i18n'
import SupportLink from '@/components/SupportLink'

interface DonationRecord {
  id: string
  organization: string
  amount: number
  donatedAt: string
  note: string | null
  link: string | null
  imageUrl: string | null
}

interface GivingStats {
  rate: number
  pledged: number
  donated: number
  orderCount: number
  donations: DonationRecord[]
}

const usd = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)

export default function GivingPage() {
  const { locale } = useLocale()
  const en = locale !== 'zh'
  const [stats, setStats] = useState<GivingStats | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    fetch('/api/giving')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(setStats)
      .catch(() => setFailed(true))
  }, [])

  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleDateString(en ? 'en-US' : 'zh-CN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })

  return (
    <main className="story">
      <section className="giving-hero">
        <div className="container split">
          <div className="split-text">
            <h1>{en ? '1% of every order helps shelter pets.' : '每笔订单的 1%，帮助收容所的毛孩子。'}</h1>
            <p>
              {en
                ? 'Every time you shop at PawLL, we set aside 1% of your order for animal shelters and rescues. There is no donation button and no extra cost to you.'
                : '每次在 PawLL 购物，我们都会把订单金额的 1% 拨入捐款池，捐给动物收容所和救助组织。无需额外操作，也不多花一分钱。'}
            </p>
          </div>
          <figure className="giving-photos">
            <span><Image src="/shelter/shelter-cats-1.jpg" alt={en ? 'Two shelter cats with feather toys' : '两只玩羽毛玩具的收容所猫咪'} fill priority sizes="(max-width: 900px) 60vw, 28vw" /></span>
            <span><Image src="/shelter/shelter-cats-2.jpg" alt={en ? 'A shelter cat with a felt ball' : '玩毛毡球的收容所猫咪'} fill priority sizes="(max-width: 900px) 40vw, 20vw" /></span>
            <figcaption>{en ? 'Photographed at Homeward Trails Animal Rescue, Virginia' : '在弗吉尼亚州 Homeward Trails 动物救助站拍摄'}</figcaption>
          </figure>
        </div>
      </section>

      {/* Pledged and donated are different things and are never added together. */}
      <section className="container giving-stats" aria-live="polite">
        {stats && stats.orderCount === 0 ? (
          <p className="giving-stats-empty">
            {en ? 'The count starts with the first paid order. Pledged and donated amounts will appear here, separately.' : '从第一笔已支付订单开始累计。承诺金额和实际捐出金额会分开显示在这里。'}
          </p>
        ) : (
          [
            { label: en ? 'Pledged to date' : '累计承诺捐款', value: stats ? usd(stats.pledged) : null, hint: en ? '1% of all paid orders, tallied automatically' : '所有已支付订单的 1%，系统自动累计' },
            { label: en ? 'Donated so far' : '已捐出', value: stats ? usd(stats.donated) : null, hint: en ? 'Delivered to shelters and rescues' : '已送达收容所与救助组织' },
            { label: en ? 'Orders contributing' : '参与订单数', value: stats ? stats.orderCount.toLocaleString() : null, hint: en ? 'Paid orders counted in the pledge' : '计入捐款池的已支付订单' },
          ].map((s) => (
            <div key={s.label}>
              <span className="giving-stat-label">{s.label}</span>
              <span className="giving-stat-value">{s.value ?? (failed ? '—' : '…')}</span>
              <span className="giving-stat-hint">{s.hint}</span>
            </div>
          ))
        )}
      </section>

      <section className="container">
        <h2>{en ? 'How it works' : '它是如何运作的'}</h2>
        <ol className="columns columns--steps">
          <li>
            <h3>{en ? 'You shop' : '你购物'}</h3>
            <p>{en ? 'Pick out toys, beds and walk gear for your pet, just like always.' : '像往常一样，为你的宠物挑选玩具、窝和外出用品。'}</p>
          </li>
          <li>
            <h3>{en ? 'We set aside 1%' : '我们拨出 1%'}</h3>
            <p>{en ? 'When your payment clears, 1% of your order’s merchandise value is added to our giving pledge.' : '你的付款确认后，订单商品金额的 1% 会计入捐款池。'}</p>
          </li>
          <li>
            <h3>{en ? 'Shelters get it' : '收容所收到它'}</h3>
            <p>{en ? 'We donate the pledged funds to local animal shelters and rescues, and log every donation right here.' : '我们把累计的款项捐给本地动物收容所和救助组织，每一笔都公示在这个页面上。'}</p>
          </li>
        </ol>
      </section>

      <section className="container giving-log-section">
        <h2>{en ? 'Donation log' : '捐款记录'}</h2>
        <p className="page-subtitle">
          {en
            ? 'Every donation we make is recorded below, newest first.'
            : '我们捐出的每一笔款项都记录在下方，最新的在最前。'}
        </p>
        {!stats && !failed && <p className="giving-log-empty">{en ? 'Loading…' : '加载中…'}</p>}
        {failed && (
          <p className="giving-log-empty">
            {en
              ? "Couldn't load the donation log right now — please check back soon."
              : '暂时无法加载捐款记录，请稍后再来看看。'}
          </p>
        )}
        {stats && stats.donations.length === 0 && (
          <div className="giving-log-empty">
            <p>
              {en
                ? 'No donations recorded yet. Our first one is being prepared, and it will be listed here.'
                : '还没有捐款记录。第一笔正在准备中，完成后会列在这里。'}
            </p>
          </div>
        )}
        {stats && stats.donations.length > 0 && (
          <ul className="giving-log">
            {stats.donations.map((d) => (
              <li key={d.id} className="giving-log-row">
                {d.imageUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element -- admin-hosted proof photo, unknown remote domain */
                  <img
                    src={d.imageUrl}
                    alt={d.organization}
                    className="giving-log-img"
                    loading="lazy"
                  />
                )}
                <div className="giving-log-body">
                  <span className="giving-log-date">{fmtDate(d.donatedAt)}</span>
                  <h3 className="giving-log-org">
                    {d.organization}
                    {d.link && (
                      <a
                        href={d.link}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={en ? `Visit ${d.organization}` : `访问 ${d.organization}`}
                      >
                        <ExternalLink size={14} />
                      </a>
                    )}
                  </h3>
                  {d.note && <p className="giving-log-note">{d.note}</p>}
                </div>
                <span className="giving-log-amount">{usd(d.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="container giving-fineprint">
        <h3>{en ? 'How the 1% is worked out' : '计算方式说明'}</h3>
        <p>
          {en
            ? 'The pledge is 1% of the merchandise subtotal of every paid order (after discounts, excluding shipping and tax). Cancelled and refunded orders are removed automatically. The numbers on this page are calculated live from our order records.'
            : '捐款池按每笔已支付订单的商品小计（扣除折扣后，不含运费和税费）的 1% 计算。已取消和已退款的订单会自动剔除。本页数字由订单记录实时计算得出。'}
        </p>
        <p>
          {en
            ? <>Donations go to local animal shelters and rescues. Want to suggest a shelter? Reach out at <SupportLink />.</>
            : <>款项将捐给本地动物收容所和救助组织。想推荐一家收容所？欢迎通过 <SupportLink /> 联系我们。</>}
        </p>
      </section>

      <section className="container closing">
        <h2>{en ? 'Something for yours, a little for theirs' : '给它一份，也给它们一份'}</h2>
        <Link href="/shop" className="btn-primary">{en ? 'Shop all' : '浏览全部商品'}</Link>
      </section>
    </main>
  )
}
