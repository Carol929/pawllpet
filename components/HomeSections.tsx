'use client'

import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, HandHeart, MapPin, RefreshCw, Truck } from 'lucide-react'
import { useLocale } from '@/lib/i18n'
import { Reveal } from '@/components/Reveal'

/**
 * Home page sections. Copy only states what the shop can stand behind: no
 * invented numbers, reviews or product claims.
 */

export function SectionHead({ title, note, href, link }: { title: string; note?: string; href?: string; link?: string }) {
  return (
    <div className="section-head">
      <div>
        <h2>{title}</h2>
        {note && <p>{note}</p>}
      </div>
      {href && link && <Link href={href} className="text-link">{link} <ArrowRight size={16} aria-hidden="true" /></Link>}
    </div>
  )
}

export function TrustBar() {
  const { locale } = useLocale()
  const zh = locale === 'zh'
  const items = [
    { icon: Truck, en: 'Free shipping over $35', zh: '满 $35 免运费' },
    { icon: RefreshCw, en: '30-day exchanges', zh: '30 天内可换货' },
    { icon: MapPin, en: 'Ships from Arlington, Virginia', zh: '弗吉尼亚州阿灵顿发货' },
    { icon: HandHeart, en: '1% pledged to animal rescues', zh: '1% 承诺捐给动物救助' },
  ]
  return (
    <ul className="container trust-bar">
      {items.map(({ icon: Icon, en, zh: cn }) => (
        <li key={en}><Icon size={20} strokeWidth={1.5} aria-hidden="true" /> {zh ? cn : en}</li>
      ))}
    </ul>
  )
}

export function ShopByPet() {
  const { locale } = useLocale()
  const zh = locale === 'zh'
  const pets = [
    {
      href: '/shop?pet=dog', image: '/lifestyle/velvet-collar.jpg', position: '50% 30%',
      title: zh ? '狗狗' : 'For dogs',
      note: zh ? '项圈、牵引绳、玩具，还有回家后的小窝' : 'Collars, leashes, toys and somewhere soft to land',
      link: zh ? '选购狗狗用品' : 'Shop Dogs',
      alt: zh ? '落叶中戴着奶油色丝绒项圈的巧克力色拉布拉多' : 'Chocolate Labrador in a cream velvet collar among autumn leaves',
    },
    {
      href: '/shop?pet=cat', image: '/lifestyle/calming-bed.jpg', position: '60% 40%',
      title: zh ? '猫咪' : 'For cats',
      note: zh ? '逗猫棒、猫薄荷小鱼、羊毛球，还有能躲起来的窝' : 'Wands, catnip fish, wool balls and places to hide',
      link: zh ? '选购猫咪用品' : 'Shop Cats',
      alt: zh ? '黑猫站在灰色毛绒窝边上' : 'Black cat standing on the edge of a plush grey bed',
    },
  ]
  return (
    <section className="container pets" aria-label={zh ? '按宠物选购' : 'Shop by pet'}>
      {pets.map((p) => (
        <Reveal key={p.href}>
          <Link href={p.href} className="pet-tile">
            <Image src={p.image} alt={p.alt} fill sizes="(max-width: 700px) 100vw, 50vw" style={{ objectPosition: p.position }} />
            <span className="pet-tile-text">
              <span className="pet-tile-title">{p.title}</span>
              <span className="pet-tile-note">{p.note}</span>
              <span className="pet-tile-link">{p.link} <ArrowRight size={16} aria-hidden="true" /></span>
            </span>
          </Link>
        </Reveal>
      ))}
    </section>
  )
}

export function ShopByMoment() {
  const { locale } = useLocale()
  const zh = locale === 'zh'
  const moments = [
    { href: '/collections/walk-essentials', image: '/lifestyle/slip-lead.jpg', title: zh ? '出门' : 'Walk', note: zh ? '牵引绳、拾便袋和收纳盒' : 'Leashes, waste bags, holders', alt: zh ? '黑色拉布拉多在门口抬头看着牵引绳' : 'Black Labrador by the door looking up at a slip lead' },
    { href: '/shop?category=toys', image: '/lifestyle/rope-ball.jpg', title: zh ? '玩耍' : 'Play', note: zh ? '球、飞盘和猫薄荷小鱼' : 'Balls, discs and catnip fish', alt: zh ? '叼着绳球奔跑的澳洲牧羊犬' : 'Australian Shepherd running with a rope ball' },
    { href: '/collections/pet-beds', image: '/lifestyle/bed-spaniel.jpg', title: zh ? '休息' : 'Rest', note: zh ? '毛绒窝和半封闭小窝' : 'Plush beds and a hideaway cave', alt: zh ? '趴在毛绒窝里的小猎犬' : 'Spaniel puppy resting in a plush bed' },
    { href: '/collections/gifts-under-15', image: '/lifestyle/wool-balls.jpg', title: zh ? '送礼' : 'Gift', note: zh ? '$15 以下的小心意' : 'Small things under $15', alt: zh ? '灰猫抱着两个羊毛球睡觉' : 'Grey cat asleep with two wool balls' },
  ]
  return (
    <section className="container">
      <SectionHead title={zh ? '为每一刻挑选' : 'For every part of the day'} href="/shop" link={zh ? '全部商品' : 'Shop all'} />
      <Reveal>
        <div className="moments">
          {moments.map((m) => (
            <Link key={m.href} href={m.href} className="moment">
              <span className="moment-img"><Image src={m.image} alt={m.alt} fill sizes="(max-width: 900px) 60vw, 25vw" /></span>
              <span className="moment-title">{m.title}</span>
              <span className="moment-note">{m.note}</span>
            </Link>
          ))}
        </div>
      </Reveal>
    </section>
  )
}

export function StoryBand() {
  const { locale } = useLocale()
  const zh = locale === 'zh'
  return (
    <section className="container">
      <Reveal className="split">
        <div className="split-img split-img--tall">
          <Image src="/lifestyle/shock-leash.jpg" alt={zh ? '主人牵着金毛在公园散步' : 'Golden retriever on a walk in the park'} fill sizes="(max-width: 900px) 100vw, 50vw" />
        </div>
        <div className="split-text">
          <h2>{zh ? '一个来自弗吉尼亚的小品牌' : 'A small pet brand from Arlington, Virginia'}</h2>
          <p>
            {zh
              ? '我们的产品不多，但每一件都尽量写清楚：用什么材料、多大尺寸、适合哪些宠物。天然羊毛做的球，竹柄逗猫棒，还有陪你们每天出门的项圈和牵引绳。'
              : 'Our range is small and specific, and we try to say plainly what each thing is made of, what size it is and which pets it suits. Balls of natural wool, a cat wand with a bamboo handle, and collars and leashes for the walk you take every day.'}
          </p>
          <Link href="/about" className="text-link">{zh ? '阅读品牌故事' : 'Read our story'} <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
      </Reveal>
    </section>
  )
}

/** Real shelter photos only here, never generated ones: this is about real animals. */
export function GivingBand() {
  const { locale } = useLocale()
  const zh = locale === 'zh'
  return (
    <section className="giving-band">
      <div className="container">
        <Reveal className="split">
          <div className="split-text">
            <h2>{zh ? '每一笔订单，都有它们的一份' : 'Every order sets something aside for them'}</h2>
            <p>
              {zh
                ? '每笔订单的 1% 会自动计入捐款池，留给动物收容所和救助组织，不需要你多付一分钱。已承诺多少、实际捐出多少，都分开列在公益页面上。'
                : 'We pledge 1% of every order to animal shelters and rescues, at no extra cost to you. What has been pledged and what has actually been donated are listed separately on our giving page.'}
            </p>
            <Link href="/giving" className="btn-secondary">{zh ? '查看公益进展' : 'See where it goes'}</Link>
          </div>
          <figure className="giving-photos">
            <span><Image src="/shelter/shelter-cats-1.jpg" alt={zh ? 'Homeward Trails 救助站的猫咪' : 'Cats at Homeward Trails Animal Rescue'} fill sizes="(max-width: 900px) 60vw, 28vw" /></span>
            <span><Image src="/shelter/shelter-cats-2.jpg" alt={zh ? 'Homeward Trails 的猫咪在玩耍' : 'A cat playing at Homeward Trails'} fill sizes="(max-width: 900px) 40vw, 20vw" /></span>
            <figcaption>{zh ? '在弗吉尼亚州 Homeward Trails 动物救助站拍摄' : 'Photographed at Homeward Trails Animal Rescue, Virginia'}</figcaption>
          </figure>
        </Reveal>
      </div>
    </section>
  )
}

export function QuizBand() {
  const { locale } = useLocale()
  const zh = locale === 'zh'
  return (
    <section className="container">
      <Reveal className="quiz-band">
        <div className="quiz-band-img">
          <Image src="/lifestyle/jingle-fish.jpg" alt={zh ? '叼着毛绒小鱼的橘猫走过来' : 'Orange cat walking over with a plush fish in its mouth'} fill sizes="(max-width: 900px) 100vw, 40vw" />
        </div>
        <div className="quiz-band-text">
          <h2>{zh ? '不知道从哪里选起？' : 'Not sure where to start?'}</h2>
          <p>{zh ? '回答几个关于它的小问题，我们帮你挑出合适的商品。' : 'Answer a few questions about your pet and we’ll point you to products that suit them.'}</p>
          <Link href="/pet-quiz" className="btn-primary">{zh ? '开始宠物问卷' : 'Take the Pet Quiz'}</Link>
        </div>
      </Reveal>
    </section>
  )
}
