'use client'

import Link from 'next/link'
import { Globe, MapPin, Store } from 'lucide-react'
import { useLocale } from '@/lib/i18n'

// PawLL has no physical retail locations. This page used to render developer
// placeholder text; it now says plainly where the products can be bought and
// where we ship. Keep it factual — update it when a real stockist exists.
export default function WhereToBuyPage() {
  const { locale } = useLocale()
  const en = locale !== 'zh'

  return (
    <main className="container page-stack">
      <div>
        <h1 className="page-title">{en ? 'Where to Buy PawLL' : '哪里可以买到 PawLL'}</h1>
        <p className="page-subtitle">
          {en
            ? 'PawLL is an online-only brand — we don’t have retail stores yet. Here is where you can shop.'
            : 'PawLL 目前只在线上销售，暂无实体门店。你可以在以下渠道购买。'}
        </p>
      </div>

      <div className="info-cards">
        <div className="info-card">
          <Globe size={28} aria-hidden="true" />
          <h3>pawllpet.com</h3>
          <p>
            {en
              ? 'Our full range of dog and cat toys, collars, leashes, and beds. Free standard shipping on orders of $80 or more.'
              : '全系列猫狗玩具、项圈、牵引绳和宠物窝。订单满 $80 免标准运费。'}
          </p>
          <p style={{ marginTop: '.75rem' }}>
            <Link href="/shop" className="btn-primary">{en ? 'Shop all products' : '浏览全部商品'} →</Link>
          </p>
        </div>

        <div className="info-card">
          <Store size={28} aria-hidden="true" />
          <h3>TikTok Shop</h3>
          <p>
            {en
              ? 'Find us on TikTok at @pawllpet, where you can also buy through our TikTok Shop.'
              : '在 TikTok 搜索 @pawllpet，也可以通过我们的 TikTok Shop 下单。'}
          </p>
          <p style={{ marginTop: '.75rem' }}>
            <a href="https://www.tiktok.com/@pawllpet" target="_blank" rel="noreferrer" className="btn-secondary">
              {en ? 'Visit @pawllpet' : '访问 @pawllpet'} →
            </a>
          </p>
        </div>

        <div className="info-card">
          <MapPin size={28} aria-hidden="true" />
          <h3>{en ? 'Where we ship' : '配送范围'}</h3>
          <p>
            {en
              ? 'Orders ship from Arlington, VA to the contiguous United States. We can’t deliver to Alaska, Hawaii, PO Boxes, or APO/FPO addresses yet.'
              : '订单从弗吉尼亚州阿灵顿发出，配送美国本土 48 州。暂不支持阿拉斯加、夏威夷、邮政信箱（PO Box）及 APO/FPO 地址。'}
          </p>
          <p style={{ marginTop: '.75rem' }}>
            <Link href="/shipping-policy" className="btn-secondary">{en ? 'Shipping details' : '配送详情'} →</Link>
          </p>
        </div>
      </div>

      <p className="page-subtitle" style={{ margin: 0 }}>
        {en ? 'Run a pet store or rescue and want to carry PawLL? ' : '如果你经营宠物店或救助机构，想要销售 PawLL 的产品，'}
        <Link href="/contact" className="about-link">{en ? 'Get in touch' : '请联系我们'} →</Link>
      </p>
    </main>
  )
}
