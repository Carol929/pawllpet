import { Resend } from 'resend'
import { SUPPORT_LABEL, SUPPORT_URL } from '@/lib/support'

function getResend() {
  const key = process.env.RESEND_API_KEY
  if (!key) return null
  return new Resend(key)
}

type SendPayload = Parameters<Resend['emails']['send']>[0]

/**
 * Send one email through Resend and surface a failure.
 *
 * Resend resolves with `{ error }` instead of throwing, so a rejected send
 * (unverified domain, exhausted quota, bad key) would otherwise look exactly
 * like a delivered one. Every failure is logged under the calling function's
 * name. `throwOnError` is for callers that tell a person "sent" — they need
 * the failure to reach them.
 */
async function deliver(
  client: Resend,
  label: string,
  payload: SendPayload,
  { throwOnError = false }: { throwOnError?: boolean } = {},
): Promise<void> {
  const { error } = await client.emails.send(payload)
  if (!error) return
  console.error(`[email] ${label} failed: ${error.name}: ${error.message}`)
  if (throwOnError) throw new Error(`Email was not sent: ${error.message}`)
}

/**
 * Make a value safe to put in email HTML, as text or inside a quoted attribute.
 *
 * Everything a person typed or another service returned goes through here
 * exactly once: names, addresses, emails, product names, notes, carrier data.
 * Anyone can register with somebody else's email address, so an unescaped name
 * would let them send that person links from our own domain.
 *
 * String() because the shipping address is a JSON column and the quiz gift name
 * comes from a request body; a number in either must not stop the email.
 */
function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** For subjects: plain text on a single line, so no line breaks and no HTML escaping. */
function singleLine(value: string): string {
  return String(value).replace(/\s+/g, ' ')
}

/*
 * Look of the customer emails. The colours are the storefront palette (cream,
 * oat, cocoa, caramel). Everything is tables and inline styles because Outlook
 * on Windows renders with Word: no flexbox, no gradients, no padding on links.
 * Georgia stands in for the site's display font, which an email cannot load.
 */
const CREAM = '#FAF7F2'
const PAPER = '#FFFDFA'
const OAT = '#EDE4D7'
const LINE = '#DDD3C6'
const COCOA = '#382D27'
const COCOA_SOFT = '#5A4D44'
const CARAMEL = '#936044'
const DISCOUNT_GREEN = '#4C6B45'
const SERIF = "Georgia,'Times New Roman',serif"
const SANS = 'Arial,Helvetica,sans-serif'

const TEXT = `margin:0;font-family:${SANS};font-size:15px;line-height:1.65;color:${COCOA};`
const SMALL = `margin:0;font-family:${SANS};font-size:13px;line-height:1.6;color:${COCOA_SOFT};`
// Not Georgia: its old-style figures make "10%" read as "1o%".
const OFFER = `margin:0;font-family:${SANS};font-size:38px;line-height:1.1;font-weight:700;color:${COCOA};`
const LINK = `color:${CARAMEL};text-decoration:underline;`
const FOOTER_LINK = `color:${COCOA};text-decoration:none;`

const heading = (html: string) =>
  `<h1 style="margin:0 0 12px;font-family:${SERIF};font-size:27px;line-height:1.25;font-weight:400;color:${COCOA};">${html}</h1>`

const subheading = (html: string) =>
  `<h2 style="margin:0 0 8px;font-family:${SERIF};font-size:18px;line-height:1.35;font-weight:400;color:${COCOA};">${html}</h2>`

const paragraph = (html: string) => `<p style="${TEXT}">${html}</p>`

const list = (items: string[]) =>
  `<ul style="margin:0 0 0 20px;padding:0;font-family:${SANS};font-size:14px;line-height:1.9;color:${COCOA};">${items
    .map((item) => `<li>${item}</li>`)
    .join('')}</ul>`

const panel = (html: string, align: 'left' | 'center' = 'left') => `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
  <tr><td align="${align}" bgcolor="${OAT}" style="background-color:${OAT};border-radius:10px;padding:22px 20px;text-align:${align};">${html}</td></tr>
</table>`

const button = (href: string, label: string) => `
<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">
  <tr><td align="center" bgcolor="${CARAMEL}" style="background-color:${CARAMEL};border-radius:10px;mso-padding-alt:14px 32px;">
    <a href="${escapeHtml(href)}" style="display:inline-block;padding:14px 32px;font-family:${SANS};font-size:16px;line-height:1.25;font-weight:700;color:#ffffff;text-decoration:none;">${label}</a>
  </td></tr>
</table>`

/** Content that starts a new section under a thin rule. */
const ruled = (html: string, align: 'left' | 'center' = 'left') => `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
  <tr><td align="${align}" style="border-top:1px solid ${LINE};padding-top:22px;text-align:${align};">${html}</td></tr>
</table>`

const trackingPanel = (label: string, trackingNumber: string, extra = '') =>
  panel(
    `<p style="${SMALL}">${label}</p>
    <p style="margin:6px 0 0;font-family:${SANS};font-size:18px;line-height:1.35;font-weight:700;letter-spacing:.5px;color:${COCOA};word-break:break-all;">${escapeHtml(trackingNumber)}</p>${extra}`,
    'center',
  )

const contactLine = (before: string, after = '') =>
  `<p style="${SMALL}text-align:center;">${before} <a href="${SUPPORT_URL}" style="${LINK}">${SUPPORT_LABEL}</a>${after}</p>`

const socialLinks = () =>
  ruled(
    `<p style="${SMALL}margin-bottom:6px;">Follow us for more pet content!</p>
    <p style="${SMALL}font-size:14px;"><a href="https://instagram.com/pawllpet" style="${LINK}">Instagram</a> &nbsp;&nbsp; <a href="https://tiktok.com/@pawllpet" style="${LINK}">TikTok</a></p>`,
    'center',
  )

const legalLinks = (shopUrl: string) =>
  `PawLL Pet<br>
          <a href="${shopUrl}/privacy-policy" style="${FOOTER_LINK}">Privacy</a> &nbsp;|&nbsp;
          <a href="${shopUrl}/terms-conditions" style="${FOOTER_LINK}">Terms</a> &nbsp;|&nbsp;
          <a href="${shopUrl}" style="${FOOTER_LINK}">pawllpet.com</a>`

/**
 * The page every customer email sits in: oat header with the colour logo, one table row per
 * section, oat footer. The logo is a PNG on a solid oat ground (email
 * clients drop SVG, and dark mode can recolour the band behind a transparent
 * image); when images are blocked its alt text reads as the wordmark.
 */
function customerEmail(sections: string[], footer = 'PawLL Pet'): string {
  const shopUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://pawllpet.com'
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>PawLL Pet</title>
</head>
<body style="margin:0;padding:0;background-color:${CREAM};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${CREAM}" style="background-color:${CREAM};">
  <tr><td align="center" style="padding:24px 8px;">
    <!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${PAPER}" style="width:100%;max-width:600px;background-color:${PAPER};border:1px solid ${LINE};border-radius:14px;border-collapse:separate;overflow:hidden;">
      <tr>
        <td align="center" bgcolor="${OAT}" style="background-color:${OAT};padding:22px 28px;">
          <img src="${shopUrl}/brand/email-logo-colour.png" width="164" height="52" alt="PawLL" style="display:block;margin:0 auto;border:0;font-family:${SERIF};font-size:26px;line-height:52px;color:${COCOA};">
        </td>
      </tr>
      <tr><td style="font-size:0;line-height:0;height:32px;">&nbsp;</td></tr>
${sections.map((html) => `      <tr><td style="padding:0 28px 24px;">${html}</td></tr>`).join('\n')}
      <tr><td style="font-size:0;line-height:0;height:8px;">&nbsp;</td></tr>
      <tr>
        <td align="center" bgcolor="${OAT}" style="background-color:${OAT};padding:22px 28px;text-align:center;">
          <p style="margin:0 0 6px;font-family:${SERIF};font-size:16px;line-height:1.4;color:${COCOA};">Love for every paw.</p>
          <p style="${SMALL}font-size:12px;">${footer}</p>
        </td>
      </tr>
    </table>
    <!--[if mso]></td></tr></table><![endif]-->
  </td></tr>
</table>
</body>
</html>`
}

/**
 * The code for a new account, a resend, or a forgotten password.
 *
 * No name in it, on purpose. This is the one email that goes to an address
 * nobody has confirmed yet, so the name may have been written by a stranger,
 * and mail apps turn a bare web address into a link even when it is escaped.
 */
export async function sendVerificationEmail(email: string, code: string): Promise<void> {
  const client = getResend()
  if (!client) {
    console.warn('RESEND_API_KEY is missing; skipping verification email send.')
    return
  }

  await deliver(client, 'sendVerificationEmail', {
    from: `${process.env.EMAIL_FROM_NAME || 'PawLL'} <${process.env.EMAIL_FROM || 'noreply@pawllpet.com'}>`,
    to: email,
    subject: 'Your PawLL Pet verification code',
    html: customerEmail([
      heading('Verify your email') +
        paragraph('Use this 6-digit code to verify your PawLL Pet account:'),
      panel(
        `<p style="margin:0;font-family:${SANS};font-size:32px;line-height:1.25;font-weight:700;letter-spacing:6px;color:${COCOA};">${code}</p>`,
        'center',
      ),
      paragraph('This code expires in 15 minutes.'),
    ]),
  })
}

export async function sendPasswordResetEmail(email: string, name: string, token: string): Promise<void> {
  const client = getResend()
  if (!client) {
    console.warn('RESEND_API_KEY is missing; skipping password reset email send.')
    return
  }

  const resetUrl = `${process.env.NEXTAUTH_URL || 'http://localhost:3000'}/auth/reset-password?token=${token}`
  await deliver(client, 'sendPasswordResetEmail', {
    from: `${process.env.EMAIL_FROM_NAME || 'PawLL'} <${process.env.EMAIL_FROM || 'noreply@pawllpet.com'}>`,
    to: email,
    subject: 'Reset your PawLL Pet password',
    html: customerEmail([
      heading(`Hi ${escapeHtml(name)}, reset your password:`) +
        `<p style="${TEXT}word-break:break-all;"><a href="${escapeHtml(resetUrl)}" style="${LINK}">${escapeHtml(resetUrl)}</a></p>`,
    ]),
  })
}

/**
 * First-order perk email: 10% off the first order of $50+ is applied
 * AUTOMATICALLY at checkout (no code — the code box stays free for promo
 * codes on top). 'welcome' goes out right after email verification;
 * 'reminder' is the one-off blast to existing accounts with no paid order.
 */
export async function sendFirstOrderPerkEmail(
  email: string,
  name: string,
  variant: 'welcome' | 'reminder' = 'welcome'
): Promise<void> {
  const client = getResend()
  if (!client) {
    console.warn('RESEND_API_KEY is missing; skipping first-order perk email.')
    return
  }

  const shopUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://pawllpet.com'
  const isWelcome = variant === 'welcome'
  const title = isWelcome ? `Welcome to the pack, ${escapeHtml(name)}!` : `Hi ${escapeHtml(name)}, your perk is still waiting`
  const intro = isWelcome
    ? 'Your account is verified — and your welcome perk is already switched on:'
    : 'You created a PawLL account but have not placed your first order yet. Your welcome perk is still active:'
  await deliver(client, 'sendFirstOrderPerkEmail', {
    from: `${process.env.EMAIL_FROM_NAME || 'PawLL'} <${process.env.EMAIL_FROM || 'noreply@pawllpet.com'}>`,
    to: email,
    subject: isWelcome
      ? 'Welcome to PawLL — 10% off your first order is active'
      : 'Your 10% first-order discount is waiting at PawLL',
    html: customerEmail(
      [
        heading(title) +
          paragraph(intro),
        panel(
          `<p style="${OFFER}">10% OFF</p>
          <p style="${TEXT}margin-top:8px;">your first order of $50+</p>`,
          'center',
        ),
        paragraph(
          '<strong>No code needed</strong> — the discount is applied automatically at checkout. It even stacks with promo codes, and orders over $35 ship free.',
        ),
        button(`${shopUrl}/shop`, 'Start Shopping'),
      ],
      `PawLL Pet<br>
          You are receiving this because you created an account at <a href="${shopUrl}" style="${FOOTER_LINK}">pawllpet.com</a>.`,
    ),
  })
}

/**
 * Welcome email for a newsletter signup. It leads with the first-order perk
 * that checkout applies on its own (10% off a first order of $50+, see
 * app/api/checkout/route.ts), so there is no code here that can expire.
 */
export async function sendNewsletterWelcomeEmail(email: string): Promise<void> {
  const client = getResend()
  if (!client) {
    console.warn('RESEND_API_KEY is missing; skipping newsletter welcome email.')
    return
  }

  const shopUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://pawllpet.com'

  await deliver(client, 'sendNewsletterWelcomeEmail', {
    from: `${process.env.EMAIL_FROM_NAME || 'PawLL Pet'} <${process.env.EMAIL_FROM || 'noreply@pawllpet.com'}>`,
    to: email,
    subject: 'Welcome to PawLL — 10% off your first order',
    html: customerEmail(
      [
        heading('Welcome to the pack!') +
          paragraph('Thanks for joining our newsletter. Here is a welcome perk for your first order:'),
        panel(
          `<p style="${SMALL}letter-spacing:1px;">WELCOME PERK</p>
          <p style="${OFFER}margin-top:6px;">10% OFF</p>
          <p style="${TEXT}margin-top:8px;">your first order of $50 or more</p>`,
          'center',
        ),
        paragraph(
          '<strong>No code needed.</strong> Create your free PawLL account and the discount is applied automatically at checkout on your first order. Orders of $35 or more ship free.',
        ),
        button(`${shopUrl}/shop`, 'Start Shopping'),
        ruled(
          subheading("As a subscriber, you'll get:") +
            list([
              'Early access to new product drops',
              'Exclusive deals and promotions',
              'Pet care tips and tricks',
              'First look at limited drops',
            ]),
        ),
        socialLinks(),
      ],
      legalLinks(shopUrl),
    ),
  }, { throwOnError: true })
}

export async function sendOrderConfirmationEmail(
  email: string,
  name: string,
  order: {
    orderId: string
    items: { name: string; quantity: number; price: number }[]
    subtotal: number
    shipping: number
    tax: number
    discountAmount?: number
    discountCode?: string | null
    total: number
    shippingAddress: Record<string, string>
  }
): Promise<void> {
  const client = getResend()
  if (!client) {
    console.warn('RESEND_API_KEY is missing; skipping order confirmation email.')
    return
  }

  const shopUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://pawllpet.com'
  const shortId = order.orderId.slice(-8).toUpperCase()
  const addr = order.shippingAddress

  const cell = `border-bottom:1px solid ${LINE};padding:10px 0;font-family:${SANS};font-size:14px;line-height:1.5;color:${COCOA};`
  const headCell = `border-bottom:1px solid ${COCOA};padding:0 0 8px;font-family:${SANS};font-size:13px;line-height:1.5;font-weight:400;color:${COCOA_SOFT};`
  const itemRows = order.items.map(i =>
    `<tr>
      <td valign="top" style="${cell}">${escapeHtml(i.name)}</td>
      <td valign="top" align="center" width="48" style="${cell}text-align:center;">${i.quantity}</td>
      <td valign="top" align="right" width="72" style="${cell}text-align:right;">$${(i.price * i.quantity).toFixed(2)}</td>
    </tr>`
  ).join('')

  const totalRow = (label: string, amount: string, style = '') =>
    `<tr>
      <td style="padding:3px 0;font-family:${SANS};font-size:14px;line-height:1.5;color:${COCOA};${style}">${label}</td>
      <td align="right" style="padding:3px 0;font-family:${SANS};font-size:14px;line-height:1.5;color:${COCOA};text-align:right;${style}">${amount}</td>
    </tr>`
  const totals = [
    totalRow('Subtotal', `$${order.subtotal.toFixed(2)}`),
    totalRow('Shipping', order.shipping === 0 ? 'FREE' : '$' + order.shipping.toFixed(2)),
    totalRow('Tax', `$${order.tax.toFixed(2)}`),
    order.discountAmount && order.discountAmount > 0
      ? totalRow(
          `Discount${order.discountCode ? ` (${escapeHtml(order.discountCode)})` : ''}`,
          `-$${order.discountAmount.toFixed(2)}`,
          `color:${DISCOUNT_GREEN};`,
        )
      : '',
    totalRow('Total', `$${order.total.toFixed(2)}`, 'padding-top:10px;font-size:17px;font-weight:700;'),
  ].join('')

  await deliver(client, 'sendOrderConfirmationEmail', {
    from: `${process.env.EMAIL_FROM_NAME || 'PawLL Pet'} <${process.env.EMAIL_FROM || 'noreply@pawllpet.com'}>`,
    to: email,
    subject: `Order Confirmed #${shortId}`,
    html: customerEmail(
      [
        heading(`Thank you, ${escapeHtml(name)}!`) +
          paragraph(
            `Thanks for your order <strong>#${shortId}</strong>! We're preparing it now and will email you a tracking number within <strong>3 business days</strong>.`,
          ),
        `<table width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <th align="left" style="${headCell}text-align:left;">Item</th>
            <th align="center" width="48" style="${headCell}text-align:center;">Qty</th>
            <th align="right" width="72" style="${headCell}text-align:right;">Price</th>
          </tr>
          ${itemRows}
        </table>`,
        panel(
          `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${totals}</table>`,
        ),
        subheading('Shipping To') +
          paragraph(`${escapeHtml(addr.fullName || name)}<br>
              ${escapeHtml(addr.street || '')}${addr.street2 ? ', ' + escapeHtml(addr.street2) : ''}<br>
              ${escapeHtml(addr.city || '')}, ${escapeHtml(addr.state || '')} ${escapeHtml(addr.zip || '')}`),
        button(`${shopUrl}/account`, 'View Order Status'),
        contactLine(
          `You'll receive a separate email with your tracking number within 3 business days.<br>
            Questions? Contact us at`,
        ),
      ],
      legalLinks(shopUrl),
    ),
  })
}

export async function sendAdminOrderNotificationEmail(order: {
  orderId: string
  customerName: string
  customerEmail: string
  items: { name: string; quantity: number; price: number }[]
  subtotal: number
  shipping: number
  tax: number
  discountAmount?: number
  discountCode?: string | null
  total: number
  shippingAddress: Record<string, string>
}): Promise<void> {
  const client = getResend()
  if (!client) {
    console.warn('RESEND_API_KEY is missing; skipping admin order notification.')
    return
  }
  const adminEmail = process.env.ADMIN_EMAIL
  if (!adminEmail) {
    console.warn('ADMIN_EMAIL is not set; skipping admin order notification.')
    return
  }

  const shopUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://pawllpet.com'
  const shortId = order.orderId.slice(-8).toUpperCase()
  const addr = order.shippingAddress

  const itemRows = order.items.map(i =>
    `<tr>
      <td style="padding: 6px 8px; border-bottom: 1px solid #eee; font-size: 14px;">${escapeHtml(i.name)}</td>
      <td style="padding: 6px 8px; border-bottom: 1px solid #eee; font-size: 14px; text-align: center;">${i.quantity}</td>
      <td style="padding: 6px 8px; border-bottom: 1px solid #eee; font-size: 14px; text-align: right;">$${(i.price * i.quantity).toFixed(2)}</td>
    </tr>`
  ).join('')

  await deliver(client, 'sendAdminOrderNotificationEmail', {
    from: `${process.env.EMAIL_FROM_NAME || 'PawLL Pet'} <${process.env.EMAIL_FROM || 'noreply@pawllpet.com'}>`,
    to: adminEmail,
    subject: `🛒 New Order #${shortId} — $${order.total.toFixed(2)} from ${singleLine(order.customerName)}`,
    html: `
      <div style="font-family: 'Helvetica Neue', Arial, sans-serif; max-width: 640px; margin: 0 auto; background: #fff;">
        <div style="background: #1f2e44; padding: 16px 24px;">
          <h2 style="color: #fff; margin: 0; font-size: 18px;">🛒 New Order — Action Required</h2>
        </div>
        <div style="padding: 24px;">
          <p style="margin: 0 0 16px; font-size: 15px; color: #333;">
            A new order needs to be fulfilled within <strong>3 business days</strong>.
          </p>

          <div style="background: #f8f6f2; border-left: 4px solid #D4B28C; padding: 12px 16px; margin-bottom: 20px;">
            <div style="font-size: 13px; color: #666;">Order ID</div>
            <div style="font-size: 18px; font-weight: 700; color: #1f2e44; letter-spacing: 1px;">#${shortId}</div>
            <div style="font-size: 12px; color: #888; margin-top: 4px;">Full ID: ${order.orderId}</div>
          </div>

          <h3 style="color: #1f2e44; font-size: 14px; margin: 16px 0 6px;">Customer</h3>
          <p style="margin: 0; font-size: 14px; color: #333;">
            ${escapeHtml(order.customerName)}<br/>
            <a href="mailto:${escapeHtml(order.customerEmail)}" style="color: #D4B28C;">${escapeHtml(order.customerEmail)}</a>
          </p>

          <h3 style="color: #1f2e44; font-size: 14px; margin: 16px 0 6px;">Ship To</h3>
          <p style="margin: 0; font-size: 14px; color: #333;">
            ${escapeHtml(addr.fullName || order.customerName)}<br/>
            ${escapeHtml(addr.street || '')}${addr.street2 ? ', ' + escapeHtml(addr.street2) : ''}<br/>
            ${escapeHtml(addr.city || '')}, ${escapeHtml(addr.state || '')} ${escapeHtml(addr.zip || '')}
          </p>

          <h3 style="color: #1f2e44; font-size: 14px; margin: 16px 0 6px;">Items</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="background: #f8f6f2;">
                <th style="text-align: left; padding: 6px 8px; font-size: 12px; color: #666;">Item</th>
                <th style="text-align: center; padding: 6px 8px; font-size: 12px; color: #666;">Qty</th>
                <th style="text-align: right; padding: 6px 8px; font-size: 12px; color: #666;">Total</th>
              </tr>
            </thead>
            <tbody>${itemRows}</tbody>
          </table>

          <div style="margin-top: 16px; font-size: 14px; color: #333;">
            <div>Subtotal: $${order.subtotal.toFixed(2)}</div>
            <div>Shipping: ${order.shipping === 0 ? 'FREE' : '$' + order.shipping.toFixed(2)}</div>
            <div>Tax: $${order.tax.toFixed(2)}</div>
            ${order.discountAmount && order.discountAmount > 0 ? `<div style="color: #2e7d32;">Discount${order.discountCode ? ` (${escapeHtml(order.discountCode)})` : ''}: -$${order.discountAmount.toFixed(2)}</div>` : ''}
            <div style="font-size: 16px; font-weight: 700; color: #1f2e44; margin-top: 4px;">Total: $${order.total.toFixed(2)}</div>
          </div>

          <div style="margin-top: 24px; text-align: center;">
            <a href="${shopUrl}/admin/orders" style="display: inline-block; background: #1f2e44; color: #fff; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: 700; font-size: 14px;">
              Open Admin → Orders
            </a>
          </div>
        </div>
      </div>
    `,
  })
}

export async function sendOrderShippedEmail(
  email: string,
  name: string,
  order: {
    orderId: string
    trackingNumber: string
    items: { name: string; quantity: number }[]
  }
): Promise<void> {
  const client = getResend()
  if (!client) {
    console.warn('RESEND_API_KEY is missing; skipping order shipped email.')
    return
  }

  const shopUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://pawllpet.com'
  const shortId = order.orderId.slice(-8).toUpperCase()

  await deliver(client, 'sendOrderShippedEmail', {
    from: `${process.env.EMAIL_FROM_NAME || 'PawLL Pet'} <${process.env.EMAIL_FROM || 'noreply@pawllpet.com'}>`,
    to: email,
    subject: `Your PawLL order #${shortId} is on the way!`,
    html: customerEmail(
      [
        heading('Your order is on the way!') +
          paragraph(
            `Hi ${escapeHtml(name)}, great news — your order <strong>#${shortId}</strong> just shipped! Use the tracking number below to follow it to your door.`,
          ),
        trackingPanel('YOUR TRACKING NUMBER', order.trackingNumber),
        subheading("What's in this shipment") +
          list(order.items.map((i) => `${escapeHtml(i.name)} <span style="color:${COCOA_SOFT};white-space:nowrap;">× ${i.quantity}</span>`)),
        button(`${shopUrl}/account`, 'View Order Details'),
        contactLine('Questions about your delivery? Contact us at'),
      ],
      legalLinks(shopUrl),
    ),
  })
}

export async function sendAdminCancellationRequestEmail(payload: {
  orderId: string
  customerName: string
  customerEmail: string
  orderStatus: string
  orderTotal: number
  reason: string
}): Promise<void> {
  const client = getResend()
  if (!client) {
    console.warn('RESEND_API_KEY is missing; skipping admin cancellation request email.')
    return
  }
  const adminEmail = process.env.ADMIN_EMAIL
  if (!adminEmail) {
    console.warn('ADMIN_EMAIL is not set; skipping admin cancellation request email.')
    return
  }

  const shopUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://pawllpet.com'
  const shortId = payload.orderId.slice(-8).toUpperCase()

  await deliver(client, 'sendAdminCancellationRequestEmail', {
    from: `${process.env.EMAIL_FROM_NAME || 'PawLL Pet'} <${process.env.EMAIL_FROM || 'noreply@pawllpet.com'}>`,
    to: adminEmail,
    subject: `Cancellation Request - Order #${shortId} from ${singleLine(payload.customerName)}`,
    html: `
      <div style="font-family: 'Helvetica Neue', Arial, sans-serif; max-width: 640px; margin: 0 auto; background: #fff;">
        <div style="background: #b91c1c; padding: 16px 24px;">
          <h2 style="color: #fff; margin: 0; font-size: 18px;">Cancellation Request - Action Required</h2>
        </div>
        <div style="padding: 24px;">
          <p style="margin: 0 0 16px; font-size: 15px; color: #333;">
            A customer has requested to cancel their order. Please review and process below.
          </p>

          <div style="background: #fef2f2; border-left: 4px solid #b91c1c; padding: 12px 16px; margin-bottom: 20px;">
            <div style="font-size: 13px; color: #666;">Order ID</div>
            <div style="font-size: 18px; font-weight: 700; color: #1f2e44; letter-spacing: 1px;">#${shortId}</div>
            <div style="font-size: 12px; color: #888; margin-top: 4px;">Status when requested: <strong>${escapeHtml(payload.orderStatus)}</strong> &nbsp;|&nbsp; Total: $${payload.orderTotal.toFixed(2)}</div>
          </div>

          <h3 style="color: #1f2e44; font-size: 14px; margin: 16px 0 6px;">Customer</h3>
          <p style="margin: 0; font-size: 14px; color: #333;">
            ${escapeHtml(payload.customerName)}<br/>
            <a href="mailto:${escapeHtml(payload.customerEmail)}" style="color: #D4B28C;">${escapeHtml(payload.customerEmail)}</a>
          </p>

          <h3 style="color: #1f2e44; font-size: 14px; margin: 16px 0 6px;">Reason from customer</h3>
          <div style="background: #f8f6f2; border-radius: 8px; padding: 14px; font-size: 14px; color: #333; white-space: pre-wrap; line-height: 1.5;">${escapeHtml(payload.reason)}</div>

          <div style="margin-top: 24px; text-align: center;">
            <a href="${shopUrl}/admin/orders" style="display: inline-block; background: #1f2e44; color: #fff; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: 700; font-size: 14px;">
              Review in Admin Dashboard
            </a>
          </div>

          <p style="margin: 20px 0 0; font-size: 12px; color: #888; text-align: center;">
            Confirming the cancellation in the admin sends the refund (if any) through Stripe. Do not refund it again in the Stripe Dashboard.
          </p>
        </div>
      </div>
    `,
  })
}

export async function sendOrderCancellationResultEmail(
  email: string,
  name: string,
  payload: {
    orderId: string
    resolution: string
    refundAmount: number
    adminNote: string | null
    orderTotal: number
  }
): Promise<void> {
  const client = getResend()
  if (!client) {
    console.warn('RESEND_API_KEY is missing; skipping cancellation result email.')
    return
  }

  const shopUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://pawllpet.com'
  const shortId = payload.orderId.slice(-8).toUpperCase()

  // The message from the team is optional in the admin form, so only point at
  // "the note below" when there is one; otherwise send them to the contact link.
  const whereToLook = payload.adminNote
    ? 'Please see the note from our team below for details.'
    : 'If you have any questions about this, please contact us using the link below.'

  const resolutionMap: Record<string, { title: string; body: string }> = {
    full_refund: {
      title: 'Order Cancelled - Full Refund Issued',
      body: `We've issued a full refund of <strong>$${payload.refundAmount.toFixed(2)}</strong> to your original payment method. Please allow <strong>5-10 business days</strong> for the refund to appear on your card statement.`,
    },
    partial_50: {
      title: 'Order Cancelled - Partial Refund Issued',
      body: `We've issued a partial refund of <strong>$${payload.refundAmount.toFixed(2)}</strong> (50% of order total) to your original payment method. Please allow <strong>5-10 business days</strong> for the refund to appear on your card statement.`,
    },
    reship: {
      title: 'Replacement Order on the Way',
      body: `Instead of a refund, we'll be shipping you a replacement order. You'll receive a separate email with a new tracking number within <strong>3 business days</strong>.`,
    },
    no_action: {
      title: 'Cancellation Request Reviewed',
      body: `After review, we are unable to process a refund or replacement for this order. ${whereToLook}`,
    },
    other: {
      title: 'Cancellation Request Processed',
      body: `Your cancellation request has been reviewed. ${payload.refundAmount > 0 ? `A refund of <strong>$${payload.refundAmount.toFixed(2)}</strong> has been issued — please allow <strong>5-10 business days</strong> to appear on your card.` : whereToLook}`,
    },
  }

  const r = resolutionMap[payload.resolution] || resolutionMap.other

  await deliver(client, 'sendOrderCancellationResultEmail', {
    from: `${process.env.EMAIL_FROM_NAME || 'PawLL Pet'} <${process.env.EMAIL_FROM || 'noreply@pawllpet.com'}>`,
    to: email,
    subject: `${r.title} - Order #${shortId}`,
    html: customerEmail([
      heading(r.title) +
        paragraph(`Hi ${escapeHtml(name)}, we've processed your cancellation request for order <strong>#${shortId}</strong>.`),
      panel(paragraph(r.body)),
      ...(payload.adminNote
        ? [
            subheading('Note from our team') +
              // <br> rather than white-space: Outlook ignores pre-wrap.
              `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr><td style="border-left:3px solid ${CARAMEL};padding:4px 0 4px 16px;">${paragraph(escapeHtml(payload.adminNote).replace(/\r?\n/g, '<br>'))}</td></tr>
        </table>`,
          ]
        : []),
      button(`${shopUrl}/account#orders`, 'View My Orders'),
      contactLine('Questions? Contact us at'),
    ]),
  })
}

export async function sendQuizGiftEmail(email: string, name: string, giftName: string): Promise<void> {
  const client = getResend()
  if (!client) {
    console.warn('RESEND_API_KEY is missing; skipping quiz gift email.')
    return
  }

  const shopUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://pawllpet.com'

  await deliver(client, 'sendQuizGiftEmail', {
    from: `${process.env.EMAIL_FROM_NAME || 'PawLL Pet'} <${process.env.EMAIL_FROM || 'noreply@pawllpet.com'}>`,
    to: email,
    subject: 'Your Free Gift is Waiting!',
    html: customerEmail(
      [
        heading(`Hi ${escapeHtml(name)}!`) +
          paragraph("Thanks for completing our Pet Quiz! We've added a special free gift to your cart:"),
        panel(
          `<p style="margin:0 0 6px;font-family:${SERIF};font-size:24px;line-height:1.3;color:${COCOA};">${escapeHtml(giftName)}</p>
          <p style="${TEXT}font-size:14px;">FREE with any purchase of $10 or more</p>`,
          'center',
        ),
        paragraph(
          "Your gift is already in your cart! Just add $10+ of products you love, and it's yours — completely free.",
        ),
        button(`${shopUrl}/shop`, 'Shop Now &amp; Claim Your Gift'),
        ruled(
          subheading('Based on your quiz results, we recommend:') +
            list([
              'Cozy beds &amp; caves for rest time',
              'Fun toys to keep your pet active',
              'Collars &amp; leashes for stylish walks',
              'Waste bags &amp; holders for cleaner outings',
            ]),
        ),
        socialLinks(),
      ],
      legalLinks(shopUrl),
    ),
  })
}

/**
 * Notify the customer that their order has shipped, with tracking info.
 * Triggered from the Stripe webhook after a Shippo label is purchased.
 */
export async function sendShippingNotificationEmail(
  email: string,
  name: string,
  data: {
    orderId: string
    carrier: string
    trackingNumber: string
    trackingUrl: string
    estimatedDelivery?: string
  },
): Promise<void> {
  const client = getResend()
  if (!client) {
    console.warn('RESEND_API_KEY is missing; skipping shipping notification email.')
    return
  }

  const shopUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://pawllpet.com'
  const shortId = data.orderId.slice(-8).toUpperCase()
  const carrierUpper = data.carrier.toUpperCase()

  await deliver(client, 'sendShippingNotificationEmail', {
    from: `${process.env.EMAIL_FROM_NAME || 'PawLL Pet'} <${process.env.EMAIL_FROM || 'noreply@pawllpet.com'}>`,
    to: email,
    subject: `Your PawLL order #${shortId} is on the way`,
    html: customerEmail(
      [
        heading('Your order is on the way') +
          paragraph(
            `Hi ${escapeHtml(name)},<br>Good news — order <strong>#${shortId}</strong> has shipped via <strong>${escapeHtml(carrierUpper)}</strong>.`,
          ),
        trackingPanel(
          'Tracking number',
          data.trackingNumber,
          data.estimatedDelivery
            ? `<p style="${SMALL}margin-top:8px;">Estimated delivery: <strong>${escapeHtml(data.estimatedDelivery)}</strong></p>`
            : '',
        ),
        button(data.trackingUrl, 'Track Package →'),
        contactLine('Questions? Contact us at', '.'),
      ],
      `PawLL Pet<br>
          <a href="${shopUrl}" style="${FOOTER_LINK}">pawllpet.com</a>`,
    ),
  })
}

const CONTACT_TOPIC_LABELS: Record<string, string> = {
  order: 'Order issue',
  product: 'Product inquiry',
  return: 'Returns & exchanges',
  partnership: 'Partnership',
  other: 'Other',
}

/**
 * Forward a contact-form message to the store inbox (ADMIN_EMAIL).
 *
 * Reply-To is the customer, so answering from the inbox reaches them directly.
 * Throws when the message cannot be delivered: the form must never tell a
 * customer "sent" for a message nobody will receive.
 */
export async function sendContactFormEmail(msg: {
  name: string
  email: string
  topic: string
  message: string
}): Promise<void> {
  const client = getResend()
  const adminEmail = process.env.ADMIN_EMAIL
  if (!client || !adminEmail) {
    throw new Error('Contact form email is not configured (RESEND_API_KEY / ADMIN_EMAIL).')
  }

  const topic = CONTACT_TOPIC_LABELS[msg.topic] || msg.topic

  await deliver(client, 'sendContactFormEmail', {
    from: `${process.env.EMAIL_FROM_NAME || 'PawLL Pet'} <${process.env.EMAIL_FROM || 'noreply@pawllpet.com'}>`,
    to: adminEmail,
    replyTo: msg.email,
    subject: `Contact form: ${topic} — ${singleLine(msg.name)}`,
    html: `
      <div style="font-family: 'Helvetica Neue', Arial, sans-serif; max-width: 640px; margin: 0 auto; background: #fff;">
        <div style="background: #1f2e44; padding: 16px 24px;">
          <h2 style="color: #fff; margin: 0; font-size: 18px;">New message from the contact form</h2>
        </div>
        <div style="padding: 24px;">
          <p style="margin: 0 0 16px; font-size: 14px; color: #555;">
            Reply to this email to answer ${escapeHtml(msg.name)} directly.
          </p>

          <h3 style="color: #1f2e44; font-size: 14px; margin: 16px 0 6px;">From</h3>
          <p style="margin: 0; font-size: 14px; color: #333;">
            ${escapeHtml(msg.name)}<br/>
            <a href="mailto:${escapeHtml(msg.email)}" style="color: #D4B28C;">${escapeHtml(msg.email)}</a>
          </p>

          <h3 style="color: #1f2e44; font-size: 14px; margin: 16px 0 6px;">Topic</h3>
          <p style="margin: 0; font-size: 14px; color: #333;">${escapeHtml(topic)}</p>

          <h3 style="color: #1f2e44; font-size: 14px; margin: 16px 0 6px;">Message</h3>
          <div style="background: #f8f6f2; border-radius: 8px; padding: 14px; font-size: 14px; color: #333; white-space: pre-wrap; line-height: 1.5;">${escapeHtml(msg.message)}</div>
        </div>
      </div>
    `,
  }, { throwOnError: true })
}
