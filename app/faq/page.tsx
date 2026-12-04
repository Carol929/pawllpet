'use client'

import { useState } from 'react'
import { useLocale, txt } from '@/lib/i18n'
import { ChevronDown } from 'lucide-react'

interface FaqItem { q: { en: string; zh: string }; a: { en: string; zh: string } }
interface FaqSection { title: { en: string; zh: string }; items: FaqItem[] }

// Every answer here must match what the site actually does. Sources of truth:
// shipping → lib/shipping-rates.ts + lib/shipping/provider.ts, cancellations →
// app/api/orders/[id]/cancel/route.ts, returns/exchanges → the two policy pages.
const faqData: FaqSection[] = [
  {
    title: { en: 'Ordering', zh: '订购' },
    items: [
      { q: { en: 'How do I place an order?', zh: '如何下单？' }, a: { en: 'Create a free PawLL account (or log in), add items to your cart, and check out. Payment is processed securely by Stripe, and you can pay with a credit or debit card.', zh: '注册（或登录）PawLL 账户后，将商品加入购物车并结算。付款由 Stripe 安全处理，可使用信用卡或借记卡支付。' } },
      { q: { en: 'Can I modify or cancel my order?', zh: '可以修改或取消订单吗？' }, a: { en: 'Orders can’t be edited after they are placed, so message us right away if something is wrong. To cancel, go to Account → Orders and choose “Request Cancellation”: an unpaid order is cancelled immediately, and for a paid order our team reviews the request and emails you the outcome. Approved refunds go back to your original payment method within 5-10 business days.', zh: '订单提交后无法修改，如有问题请立即联系我们。如需取消，请在「账户 → 订单」中点击「申请取消订单」：未付款的订单会立即取消；已付款的订单由我们的团队审核，并通过邮件通知结果。获批的退款将在 5-10 个工作日内原路退回。' } },
      { q: { en: 'Do you offer gift wrapping?', zh: '提供礼品包装吗？' }, a: { en: 'Not at the moment. Orders ship in our regular packaging, and there is no gift-wrap or gift-note option at checkout yet.', zh: '暂时没有。订单使用常规包装发货，结算时暂不提供礼品包装或贺卡选项。' } },
    ],
  },
  {
    title: { en: 'Shipping', zh: '物流' },
    items: [
      { q: { en: 'How long does shipping take?', zh: '配送需要多长时间？' }, a: { en: 'Orders usually leave our Arlington, VA warehouse within 1-2 business days. At checkout you pick from live carrier options (for example USPS or UPS), each shown with its own delivery estimate — typically 2-7 business days depending on the service and your address.', zh: '订单通常在 1-2 个工作日内从弗吉尼亚州阿灵顿的仓库发出。结算时可在实时承运商选项（如 USPS、UPS）中选择，每个选项都会显示预计送达时间——视服务和地址而定，通常为 2-7 个工作日。' } },
      { q: { en: 'Do you ship internationally?', zh: '支持国际配送吗？' }, a: { en: 'Not yet. We currently ship within the contiguous United States only, and we can’t deliver to Alaska, Hawaii, PO Boxes, or APO/FPO addresses.', zh: '暂不支持。目前仅配送美国本土 48 州，无法配送至阿拉斯加、夏威夷、邮政信箱（PO Box）或 APO/FPO 地址。' } },
      { q: { en: 'Is there free shipping?', zh: '有免运费吗？' }, a: { en: 'Yes. Standard shipping is free on orders of $35 or more, and our pet beds and caves always ship free on standard. For everything else, shipping is calculated at checkout from your address and the weight of your order.', zh: '有。订单满 $35 免标准运费；宠物床和宠物窝不限金额均免标准运费。其他情况下，运费会在结算时根据收货地址和订单重量计算。' } },
    ],
  },
  {
    title: { en: 'Returns & Refunds', zh: '退换货' },
    items: [
      { q: { en: 'What is your return policy?', zh: '退货政策是什么？' }, a: { en: 'You can request a refund within 30 days of delivery if an item arrives damaged or defective, differs significantly from its description, or is not what you ordered. We don’t refund change-of-mind purchases, but unused items in their original packaging can be exchanged for another size or color within 30 days. See our Returns Policy and Exchange Policy pages for details.', zh: '如商品到货时损坏或存在质量缺陷、与描述严重不符或发错商品，可在收货后 30 天内申请退款。因个人原因不想要的商品不支持退款，但未使用且原包装完好的商品可在 30 天内换成其他尺码或颜色。详情请查看退货政策和换货政策页面。' } },
      { q: { en: 'How do I initiate a return?', zh: '如何发起退货？' }, a: { en: 'Send us a message through our contact form with your order number and a description of the issue. We reply by email, where you can send photos or a short video of the problem. Requests are reviewed within 1-2 business days, and approved returns receive a prepaid return label by email.', zh: '通过联系表单告诉我们订单号和问题描述。我们会通过邮件回复，届时您可以发送问题的照片或短视频。申请会在 1-2 个工作日内审核，获批后我们会通过邮件发送预付运费的退货标签。' } },
      { q: { en: 'When will I receive my refund?', zh: '多久能收到退款？' }, a: { en: 'Refunds are issued to your original payment method within 5-7 business days after we receive and inspect the returned item. Your bank or card issuer may need another 3-5 business days to post it.', zh: '我们收到并检查退货商品后，会在 5-7 个工作日内将退款原路退回。银行或发卡机构可能还需要 3-5 个工作日入账。' } },
    ],
  },
  {
    title: { en: 'Products', zh: '产品' },
    items: [
      { q: { en: 'What are your products made of, and how do I use them safely?', zh: '产品用的是什么材质？怎样安全使用？' }, a: { en: 'Most product pages list the material (for example TPR, natural wool, or polyester webbing), so you can check it against your pet’s needs. Choose a size that suits your pet, supervise play, and replace anything that shows wear — no toy is indestructible. Our journal post “How to Check a Pet Toy’s Materials” and the Product Safety page go into more detail.', zh: '大多数商品页面都写明了材质（例如 TPR、天然羊毛、涤纶织带），方便你对照自家宠物的情况。请按宠物体型选择尺码，在看护下使用，有磨损及时更换——没有任何玩具是咬不坏的。博客文章《怎样看懂宠物玩具的材质》和产品安全页面有更多说明。' } },
      { q: { en: 'What sizes are available?', zh: '有哪些尺码？' }, a: { en: 'It depends on the product. Each product page lists the options you can choose (for example Medium or Large collars). If you are not sure which size fits your pet, message us through the contact form before ordering and we will help.', zh: '因商品而异。每个商品页面都会列出可选规格（例如项圈的 M 码或 L 码）。如果不确定哪个尺码适合您的宠物，请在下单前通过联系表单咨询，我们会帮您挑选。' } },
    ],
  },
  {
    title: { en: 'Account & Rewards', zh: '账户与积分' },
    items: [
      { q: { en: 'How do Paw Points work?', zh: '爪印积分怎么用？' }, a: { en: 'Paw Points is our upcoming rewards program — it hasn’t launched yet. Create an account now and we’ll let you know the moment it goes live.', zh: '爪印积分是我们即将推出的奖励计划，目前尚未上线。现在注册账户，上线后我们会第一时间通知您。' } },
      { q: { en: 'How do I reset my password?', zh: '如何重置密码？' }, a: { en: 'Click "Forgot password?" on the login page. Enter your email and follow the instructions sent to your inbox.', zh: '在登录页面点击"忘记密码？"，输入邮箱后按照收到的邮件指示操作。' } },
    ],
  },
]

export default function FaqPage() {
  const { locale } = useLocale()
  const [openItems, setOpenItems] = useState<Set<string>>(new Set())

  function toggle(id: string) {
    setOpenItems(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  return (
    <main className="container page-stack">
      <h1 className="page-title">{locale === 'zh' ? '常见问题' : 'Frequently Asked Questions'}</h1>
      <p className="page-subtitle">{locale === 'zh' ? '找到你需要的答案' : 'Find the answers you need'}</p>

      <div className="faq-sections">
        {faqData.map((section, si) => (
          <div key={si} className="faq-section">
            <h2 className="faq-section-title">{txt(section.title, locale)}</h2>
            {section.items.map((item, qi) => {
              const id = `${si}-${qi}`
              const isOpen = openItems.has(id)
              return (
                <div key={id} className={`faq-item ${isOpen ? 'faq-item--open' : ''}`}>
                  <button className="faq-question" onClick={() => toggle(id)}>
                    <span>{txt(item.q, locale)}</span>
                    <ChevronDown size={18} className={`faq-chevron ${isOpen ? 'faq-chevron--open' : ''}`} />
                  </button>
                  {isOpen && <div className="faq-answer">{txt(item.a, locale)}</div>}
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </main>
  )
}
