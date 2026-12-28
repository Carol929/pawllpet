'use client'

import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { useLocale } from '@/lib/i18n'
import { Reveal } from '@/components/Reveal'
import SupportLink from '@/components/SupportLink'

export default function AboutPage() {
  const { locale } = useLocale()
  const en = locale !== 'zh'

  return (
    <main className="story">
      <section className="container story-hero">
        <div>
          <h1>Love for every paw.</h1>
          <p>
            {en
              ? 'PawLL is a small pet brand based in Arlington, Virginia. We sell toys, collars, leashes, beds and walk essentials for dogs and cats, and pledge 1% of every order to animal shelters and rescues.'
              : 'PawLL 是一家位于弗吉尼亚州阿灵顿的小型宠物品牌。我们为猫狗提供玩具、项圈、牵引绳、宠物窝和外出用品，并承诺把每笔订单的 1% 捐给动物收容所和救助组织。'}
          </p>
        </div>
        <div className="story-hero-img">
          <Image src="/lifestyle/shock-leash.jpg" alt={en ? 'Golden retriever on a walk in the park' : '主人牵着金毛在公园散步'} fill priority sizes="(max-width: 900px) 100vw, 55vw" style={{ objectPosition: '50% 62%' }} />
        </div>
      </section>

      <section className="container story-mission">
        <h2>{en ? 'Our mission' : '我们的使命'}</h2>
        <div>
          <p className="story-large">
            {en
              ? 'At PawLL, we believe life is better with pets, and that shopping for them should be simple. For every product we try to say plainly what it is made of, what size it is, and which pets it suits.'
              : 'PawLL 相信，有宠物相伴的生活更美好，为它们挑选用品也应该简单明了。每件产品，我们都尽量写清楚它用什么材料、多大尺寸、适合哪些宠物。'}
          </p>
          <p>
            {en
              ? 'Our range is small and specific: balls made of natural wool, a cat wand with a bamboo handle, natural feathers and silver vine, plush fish toys with a natural catnip core, plus collars, leashes and beds for everyday life with dogs and cats.'
              : '我们的产品不多，但每一件都说得清楚：天然羊毛做的球，竹柄配天然羽毛和木天蓼的逗猫棒，内含天然猫薄荷的毛绒鱼玩具，还有猫狗日常要用的项圈、牵引绳和宠物窝。'}
          </p>
        </div>
      </section>

      <section className="container story-rows">
        <Reveal className="split">
          <div className="split-img"><Image src="/lifestyle/wool-balls.jpg" alt={en ? 'Grey cat asleep with two wool balls' : '灰猫抱着两个羊毛球睡觉'} fill sizes="(max-width: 900px) 100vw, 50vw" /></div>
          <div className="split-text">
            <h2>{en ? 'Materials you can name' : '说得出名字的材料'}</h2>
            <p>{en ? 'Our wool balls are natural wool. Our cat wand is a bamboo handle with natural feathers and silver vine. Our plush fish have a natural catnip core.' : '羊毛球用的是天然羊毛；逗猫棒是竹柄配天然羽毛和木天蓼；毛绒鱼里装的是天然猫薄荷。'}</p>
          </div>
        </Reveal>
        <Reveal className="split split--flip">
          <div className="split-text">
            <h2>{en ? 'Safety first' : '安全优先'}</h2>
            <p>{en ? 'Pick the size that suits your pet, stay close during play, and replace a toy once it shows wear. Most product pages name the material (TPR, natural wool, polyester webbing) so you can judge what suits your pet.' : '按宠物的体型选尺码，玩的时候在旁边看着，玩具有磨损就及时更换。大多数商品页都写明了材质（如 TPR、天然羊毛、涤纶织带），方便你判断是否适合自家宠物。'}</p>
          </div>
          <div className="split-img"><Image src="/lifestyle/rope-ball.jpg" alt={en ? 'Australian Shepherd running with a rope ball' : '叼着绳球奔跑的澳洲牧羊犬'} fill sizes="(max-width: 900px) 100vw, 50vw" style={{ objectPosition: '50% 40%' }} /></div>
        </Reveal>
      </section>

      <section className="giving-band">
        <div className="container">
          <div className="split">
            <div className="split-text">
              <h2>{en ? 'Giving back with Homeward Trails Animal Rescue' : '与 Homeward Trails 动物救助一起回馈'}</h2>
              <p>
                {en
                  ? 'We believe every animal deserves a loving home. PawLL partners with Homeward Trails Animal Rescue in Fairfax, Virginia, an organization that rescues animals from high-kill shelters and provides them with foster care until they find their forever families.'
                  : '我们相信每只动物都应该有一个温暖的家。PawLL 与位于弗吉尼亚州费尔法克斯的 Homeward Trails Animal Rescue 合作。这家机构从高安乐死率的收容所救出动物，为它们提供寄养家庭，直到找到永远的家。'}
              </p>
            </div>
            <figure className="giving-photos">
              <span><Image src="/shelter/shelter-cats-1.jpg" alt={en ? 'Cats at Homeward Trails Animal Rescue' : 'Homeward Trails 救助站的猫咪'} fill sizes="(max-width: 900px) 60vw, 28vw" /></span>
              <span><Image src="/shelter/shelter-cats-2.jpg" alt={en ? 'A cat playing at Homeward Trails' : 'Homeward Trails 的猫咪在玩耍'} fill sizes="(max-width: 900px) 40vw, 20vw" /></span>
              <figcaption>{en ? 'Furry friends waiting for their forever homes' : '毛茸茸的朋友们等待着它们永远的家'}</figcaption>
            </figure>
          </div>

          <div className="columns">
            <div>
              <h3>{en ? 'Visits and volunteering' : '走访救助站与志愿服务'}</h3>
              <p>{en ? 'Our team regularly visits Homeward Trails to volunteer, provide supplies, and spend time with animals awaiting adoption.' : '我们的团队定期走访 Homeward Trails，提供志愿服务和物资，陪伴等待领养的动物。'}</p>
            </div>
            <div>
              <h3>{en ? 'Adoption support' : '领养支持'}</h3>
              <p>{en ? 'We support adoption events and help connect shelters with potential pet parents.' : '我们支持领养活动，帮助救助站与潜在的宠物家长建立联系。'}</p>
            </div>
            <div>
              <h3>{en ? 'The 1% pledge' : '1% 捐赠承诺'}</h3>
              <p>{en ? '1% of every order is set aside for animal shelters and rescues. It is tallied live, donated regularly, and logged publicly.' : '每笔订单的 1% 会自动计入捐款池，捐给动物收容所和救助组织：实时累计、定期捐出、公开记录。'}</p>
            </div>
          </div>
          <p className="story-giving-foot">
            <Link href="/giving" className="text-link">{en ? 'See our giving tracker' : '查看捐赠追踪'} <ArrowRight size={16} aria-hidden="true" /></Link>
            <span>{en ? <>Know a shelter we should talk to? Tell us at <SupportLink /></> : <>想推荐一家救助站？欢迎通过 <SupportLink /> 联系我们</>}</span>
          </p>
        </div>
      </section>

      <section className="container closing">
        <h2>{en ? 'Come and meet the range' : '来看看我们的产品'}</h2>
        <p>{en ? 'Toys, collars, leashes and beds for the dogs and cats you love.' : '给你心爱的猫狗：玩具、项圈、牵引绳和小窝。'}</p>
        <div className="closing-actions">
          <Link href="/shop?pet=dog" className="btn-primary">{en ? 'Shop Dogs' : '狗狗用品'}</Link>
          <Link href="/shop?pet=cat" className="btn-secondary">{en ? 'Shop Cats' : '猫咪用品'}</Link>
        </div>
      </section>
    </main>
  )
}
