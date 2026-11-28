'use client'

import { useLocale } from '@/lib/i18n'
import SupportLink from '@/components/SupportLink'

// Keep this page in step with the code that decides shipping:
//   lib/shipping-rates.ts        — free-standard order threshold, free-shipping
//                                  products (beds + caves), AK/HI and PO Box rules
//   lib/shipping/provider.ts     — live carrier rates at checkout (Shippo)
// Do not quote fixed prices here: rates are live and vary by address and weight.
export default function ShippingPolicyPage() {
  const { locale } = useLocale()

  if (locale === 'zh') {
    return (
      <main className="container page-stack">
        <h1 className="page-title">配送政策</h1>
        <div className="policy-content">
          <section><h2>配送方式</h2>
            <p>所有订单从弗吉尼亚州阿灵顿发出。结算时会根据收货地址和订单重量，实时显示承运商（如 USPS、UPS）的运费和预计送达时间。</p>
            <table className="policy-table"><thead><tr><th>方式</th><th>时效</th><th>费用</th></tr></thead><tbody>
              <tr><td>标准配送（价格最低的承运商选项）</td><td>通常 2-7 个工作日，各选项的具体时效在结算时显示</td><td>结算时计算；订单满 $35 免运费</td></tr>
              <tr><td>更快的选项（承运商提供时）</td><td>结算时显示</td><td>结算时计算</td></tr>
            </tbody></table>
            <p>宠物床和宠物窝不限订单金额，均免标准运费。与其他商品一起下单时，只需为其他商品支付运费。</p>
          </section>
          <section><h2>配送范围</h2><p>目前仅配送美国本土（48 州及华盛顿特区）。暂不支持阿拉斯加、夏威夷、邮政信箱（PO Box）及 APO/FPO 地址，也不支持国际配送。</p></section>
          <section><h2>处理时间</h2><p>订单通常在 1-2 个工作日内处理发货。节假日期间可能略有延迟。</p></section>
          <section><h2>订单追踪</h2><p>发货后您将收到包含追踪号码的邮件通知。您也可以在「我的账户」中查看订单状态。</p></section>
          <section><h2>配送问题</h2><p>如果您的包裹丢失或损坏，请在收到（或预计收到）后 7 天内通过 <SupportLink /> 联系我们。</p></section>
        </div>
      </main>
    )
  }

  return (
    <main className="container page-stack">
      <h1 className="page-title">Shipping Policy</h1>
      <div className="policy-content">
        <section><h2>Shipping Methods</h2>
          <p>All orders ship from Arlington, VA. At checkout you see live rates and delivery estimates from the carriers that serve your address (for example USPS and UPS), based on your address and the weight of your order.</p>
          <table className="policy-table"><thead><tr><th>Method</th><th>Delivery Time</th><th>Cost</th></tr></thead><tbody>
            <tr><td>Standard (the lowest-priced carrier option)</td><td>Typically 2-7 business days; each option shows its own estimate at checkout</td><td>Calculated at checkout. Free on orders of $35 or more</td></tr>
            <tr><td>Faster options (when a carrier offers them)</td><td>Shown at checkout</td><td>Calculated at checkout</td></tr>
          </tbody></table>
          <p>Pet beds and caves ship free on standard at any order size. If you order them together with other items, you only pay shipping for the other items.</p>
        </section>
        <section><h2>Where We Ship</h2><p>We currently ship within the contiguous United States only (the lower 48 states and Washington, DC). We can&apos;t deliver to Alaska, Hawaii, PO Boxes, or APO/FPO addresses yet, and we don&apos;t ship internationally.</p></section>
        <section><h2>Processing Time</h2><p>Orders are typically processed and shipped within 1-2 business days. During peak seasons, processing may take slightly longer.</p></section>
        <section><h2>Order Tracking</h2><p>Once shipped, you will receive an email with your tracking number. You can also track orders in your account dashboard.</p></section>
        <section><h2>Shipping Issues</h2><p>If your package is lost or damaged, please contact us at <SupportLink /> within 7 days of receiving (or expected delivery of) your order.</p></section>
      </div>
    </main>
  )
}
