'use client'

import { useLocale } from '@/lib/i18n'
import { Heart, Shield, Leaf, Users, Home, HandHeart } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import SupportLink from '@/components/SupportLink'

export default function AboutPage() {
  const { locale } = useLocale()
  const en = locale !== 'zh'

  return (
    <main className="container page-stack">
      {/* Hero */}
      <section className="about-hero">
        <h1 className="about-hero-title">Love for every paw.</h1>
        <p className="about-hero-slogan">
          {en
            ? 'PawLL is a small pet brand based in Arlington, Virginia. We sell toys, collars, leashes, beds and walk essentials for dogs and cats, and pledge 1% of every order to animal shelters and rescues.'
            : 'PawLL 是一家位于弗吉尼亚州阿灵顿的小型宠物品牌。我们为猫狗提供玩具、项圈、牵引绳、宠物窝和外出用品，并承诺把每笔订单的 1% 捐给动物收容所和救助组织。'}
        </p>
      </section>

      {/* Mission */}
      <section className="about-section">
        <h2>{en ? 'Our Mission' : '我们的使命'}</h2>
        <p>
          {en
            ? 'At PawLL, we believe life is better with pets, and that shopping for them should be simple. For every product we try to say plainly what it is made of, what size it is, and which pets it suits.'
            : 'PawLL 相信，有宠物相伴的生活更美好，为它们挑选用品也应该简单明了。每件产品，我们都尽量写清楚它用什么材料、多大尺寸、适合哪些宠物。'}
        </p>
        <p>
          {en
            ? 'Founded in Arlington, Virginia, PawLL was born from a love for animals. Our range is small and specific: balls made of natural wool, a cat wand with a bamboo handle, natural feathers and silver vine, plush fish toys with a natural catnip core — plus collars, leashes and beds for everyday life with dogs and cats.'
            : '创立于弗吉尼亚州阿灵顿，PawLL 源于对动物的热爱。我们的产品不多，但每一件都说得清楚：天然羊毛做的球，竹柄配天然羽毛和木天蓼的逗猫棒，内含天然猫薄荷的毛绒鱼玩具 —— 还有猫狗日常要用的项圈、牵引绳和宠物窝。'}
        </p>
      </section>

      {/* Values */}
      <section className="about-section">
        <h2>{en ? 'What We Stand For' : '我们的价值观'}</h2>
        <div className="info-cards">
          <div className="info-card">
            <Leaf size={28} />
            <h3>{en ? 'Materials You Can Name' : '说得出名字的材料'}</h3>
            <p>{en ? 'Our wool balls are natural wool. Our cat wand is a bamboo handle with natural feathers and silver vine. Our plush fish have a natural catnip core.' : '羊毛球用的是天然羊毛；逗猫棒是竹柄配天然羽毛和木天蓼；毛绒鱼里装的是天然猫薄荷。'}</p>
          </div>
          <div className="info-card">
            <Shield size={28} />
            <h3>{en ? 'Safety First' : '安全优先'}</h3>
            <p>{en ? 'Pick the size that suits your pet, stay close during play, and replace a toy once it shows wear. Most product pages name the material — TPR, natural wool, polyester webbing — so you can judge what suits your pet.' : '按宠物的体型选尺码，玩的时候在旁边看着，玩具有磨损就及时更换。大多数商品页都写明了材质（如 TPR、天然羊毛、涤纶织带），方便你判断是否适合自家宠物。'}</p>
          </div>
          <div className="info-card">
            <Heart size={28} />
            <h3>{en ? 'Designed with Love' : '用心设计'}</h3>
            <p>{en ? 'We pour care into every detail — because pets give us everything, and they deserve the best.' : '我们用心打磨每一个细节 —— 因为宠物给了我们一切，它们值得最好的。'}</p>
          </div>
          <div className="info-card">
            <Users size={28} />
            <h3>{en ? 'Community' : '社区'}</h3>
            <p>{en ? 'Building a community of pet lovers who want to make a difference for shelter animals, one paw at a time.' : '建立一个宠物爱好者社区，一起为等待领养的动物带来改变，一步一个爪印。'}</p>
          </div>
        </div>
      </section>

      {/* Shelter Partnership */}
      <section className="about-section about-shelter">
        <div className="about-shelter-header">
          <HandHeart size={36} />
          <h2>{en ? 'Giving Back: Homeward Trails Animal Rescue' : '回馈社会：Homeward Trails 动物救助'}</h2>
        </div>
        <p>
          {en
            ? 'We believe every animal deserves a loving home. PawLL proudly partners with Homeward Trails Animal Rescue in Fairfax, Virginia — a dedicated organization that rescues animals from high-kill shelters and provides them with foster care until they find their forever families.'
            : '我们相信每只动物都应该有一个温暖的家。PawLL 自豪地与位于弗吉尼亚州费尔法克斯的 Homeward Trails Animal Rescue 合作 —— 这是一个致力于从高安乐死率收容所救助动物的组织，为它们提供寄养家庭，直到找到永远的家。'}
        </p>

        {/* Shelter Photos */}
        <div className="about-photo-gallery">
          <div className="about-photo-item">
            <Image
              src="/shelter/shelter-cats-1.jpg"
              alt={en ? 'Cats at Homeward Trails Animal Rescue' : 'Homeward Trails 救助站的猫咪'}
              width={600}
              height={450}
              className="about-photo-img"
            />
            <p className="about-photo-caption">
              {en ? 'Furry friends waiting for their forever homes' : '毛茸茸的朋友们等待着它们永远的家'}
            </p>
          </div>
          <div className="about-photo-item">
            <Image
              src="/shelter/shelter-cats-2.jpg"
              alt={en ? 'A cat playing at Homeward Trails' : 'Homeward Trails 的猫咪在玩耍'}
              width={600}
              height={450}
              className="about-photo-img"
            />
            <p className="about-photo-caption">
              {en ? 'Every visit reminds us why we do what we do' : '每次拜访都提醒我们为何要做这件事'}
            </p>
          </div>
        </div>

        <div className="about-shelter-grid">
          <div className="about-shelter-card">
            <Home size={24} />
            <h3>{en ? 'Shelter Visits & Volunteering' : '走访救助站与志愿服务'}</h3>
            <p>{en
              ? 'Our team regularly visits Homeward Trails to volunteer, provide supplies, and spend time with animals awaiting adoption.'
              : '我们的团队定期走访 Homeward Trails，提供志愿服务和物资，陪伴等待领养的动物。'}</p>
          </div>
          <div className="about-shelter-card">
            <Heart size={24} />
            <h3>{en ? 'Adoption Support' : '领养支持'}</h3>
            <p>{en
              ? 'We support adoption events and help connect shelters with potential pet parents. Adopt, don\'t shop — and when you do shop, shop PawLL.'
              : '我们支持领养活动，帮助救助站与潜在的宠物家长建立联系。领养代替购买 —— 当你需要购物时，选择 PawLL。'}</p>
          </div>
          <div className="about-shelter-card">
            <HandHeart size={24} />
            <h3>{en ? 'The 1% Pledge' : '1% 捐赠承诺'}</h3>
            <p>{en
              ? '1% of every order is automatically pledged to animal shelters and rescues — tallied live, donated regularly, and logged publicly.'
              : '每笔订单的 1% 会自动计入捐款池，捐给动物收容所和救助组织 —— 实时累计、定期捐出、公开记录。'}</p>
          </div>
        </div>

        <div className="about-shelter-partners">
          <h3>{en ? 'Our Partner' : '我们的合作伙伴'}</h3>
          <ul>
            <li><strong>Homeward Trails Animal Rescue</strong> — Fairfax, VA</li>
          </ul>
          <p className="about-shelter-note">
            {en
              ? <>Want to partner with us or suggest a shelter? Reach out at <SupportLink /></>
              : <>想与我们合作或推荐救助站？请通过 <SupportLink /> 联系我们</>}
          </p>
          <Link href="/giving" className="about-link">
            {en ? 'See our live giving tracker →' : '查看实时捐赠追踪 →'}
          </Link>
        </div>
      </section>

      {/* Our Story (a "video coming soon" placeholder box used to sit here) */}
      <section className="about-section about-video-section">
        <h2>{en ? 'Our Story' : '我们的故事'}</h2>
        <p>
          {en
            ? 'From a small idea in Arlington to a pet brand that pledges 1% of every order to animal shelters and rescues, our journey has been driven by one belief: life is better with pets.'
            : '从阿灵顿的一个小小想法，到一个承诺把每笔订单 1% 捐给动物收容所和救助组织的宠物品牌，我们的旅程始终由一个信念驱动：有宠物相伴的生活更美好。'}
        </p>
      </section>

      {/* CTA */}
      <section className="about-cta">
        <h2>{en ? 'Join the PawLL Family' : '加入 PawLL 大家庭'}</h2>
        <p>{en
          ? 'Every purchase supports shelter animals: 1% of every order is pledged to animal shelters and rescues. Love for every paw.'
          : '每一次购买都支持救助动物：每笔订单的 1% 会承诺捐给动物收容所和救助组织。把爱献给每一只爪子。'}</p>
        <Link href="/shop" className="btn-primary">{en ? 'Shop Now' : '立即购物'} →</Link>
      </section>
    </main>
  )
}
