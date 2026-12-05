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

export async function sendVerificationEmail(email: string, name: string, code: string): Promise<void> {
  const client = getResend()
  if (!client) {
    console.warn('RESEND_API_KEY is missing; skipping verification email send.')
    return
  }

  await deliver(client, 'sendVerificationEmail', {
    from: `${process.env.EMAIL_FROM_NAME || 'PawLL'} <${process.env.EMAIL_FROM || 'noreply@pawllpet.com'}>`,
    to: email,
    subject: 'Your PawLL Pet verification code',
    html: `
      <div style="font-family: Arial, sans-serif; padding: 12px;">
        <h2>Hi ${name}, verify your email</h2>
        <p>Use this 6-digit code to verify your PawLL Pet account:</p>
        <p style="font-size: 32px; font-weight: 700; letter-spacing: 4px;">${code}</p>
        <p>This code expires in 15 minutes.</p>
      </div>
    `,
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
    html: `<p>Hi ${name}, reset your password:</p><p><a href="${resetUrl}">${resetUrl}</a></p>`,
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
  const heading = isWelcome ? `Welcome to the pack, ${name}! 🐾` : `Hi ${name}, your perk is still waiting 🐾`
  const intro = isWelcome
    ? 'Your account is verified — and your welcome perk is already switched on:'
    : 'You created a PawLL account but have not placed your first order yet. Your welcome perk is still active:'
  // Email-client-safe markup: tables + inline styles only, absolute image URL,
  // system fonts. Brand palette: navy #1f2e44, gold #D4B28C, cream #faf8f5.
  await deliver(client, 'sendFirstOrderPerkEmail', {
    from: `${process.env.EMAIL_FROM_NAME || 'PawLL'} <${process.env.EMAIL_FROM || 'noreply@pawllpet.com'}>`,
    to: email,
    subject: isWelcome
      ? 'Welcome to PawLL — 10% off your first order is active 🐾'
      : 'Your 10% first-order discount is waiting at PawLL 🐾',
    html: `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#faf8f5;padding:32px 12px;">
  <tr><td align="center">
    <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #ececec;">
      <tr>
        <td style="background-color:#1f2e44;padding:30px 40px;text-align:center;">
          <img src="${shopUrl}/logo.png" width="76" height="76" alt="PawLL" style="display:inline-block;border-radius:50%;background-color:#ffffff;">
          <div style="font-family:Arial,Helvetica,sans-serif;font-size:22px;font-weight:800;color:#faf8f5;letter-spacing:2px;margin-top:12px;">PawLL</div>
        </td>
      </tr>
      <tr>
        <td style="padding:36px 40px 6px;font-family:Arial,Helvetica,sans-serif;">
          <h1 style="margin:0 0 12px;font-size:23px;line-height:1.3;color:#1c2333;">${heading}</h1>
          <p style="margin:0;font-size:15px;line-height:1.65;color:#3c4453;">${intro}</p>
        </td>
      </tr>
      <tr>
        <td style="padding:24px 40px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td style="background-color:#1f2e44;border-radius:14px;padding:30px 20px;text-align:center;">
                <div style="font-family:Arial,Helvetica,sans-serif;font-size:38px;font-weight:800;color:#D4B28C;line-height:1;">10% OFF</div>
                <div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#faf8f5;margin-top:10px;">your first order of $50+</div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr>
        <td style="padding:0 40px;font-family:Arial,Helvetica,sans-serif;">
          <p style="margin:0;font-size:14px;line-height:1.7;color:#3c4453;"><strong style="color:#1c2333;">No code needed</strong> — the discount is applied automatically at checkout. It even stacks with promo codes, and orders over $35 ship free.</p>
        </td>
      </tr>
      <tr>
        <td align="center" style="padding:28px 40px 38px;">
          <a href="${shopUrl}/shop" style="display:inline-block;background-color:#D4B28C;color:#1c2333;font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:700;text-decoration:none;padding:15px 46px;border-radius:999px;">Start Shopping</a>
        </td>
      </tr>
      <tr>
        <td style="background-color:#f5f0ea;padding:20px 40px;text-align:center;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.7;color:#8a8f98;">
          PawLL Pet · Arlington, VA<br>
          You are receiving this because you created an account at <a href="${shopUrl}" style="color:#8a6a3f;text-decoration:none;">pawllpet.com</a>.
        </td>
      </tr>
    </table>
  </td></tr>
</table>
    `,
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
    subject: 'Welcome to PawLL — 10% off your first order 🐾',
    html: `
      <div style="font-family: 'Helvetica Neue', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #fffdf8;">
        <!-- Header -->
        <div style="background: #1f2e44; padding: 24px 32px; text-align: center;">
          <h1 style="color: #D4B28C; margin: 0; font-size: 24px; letter-spacing: 1px;">PawLL Pet</h1>
          <p style="color: #e5e7eb; margin: 6px 0 0; font-size: 13px;">Premium Pet Essentials</p>
        </div>

        <!-- Body -->
        <div style="padding: 32px;">
          <h2 style="color: #1f2e44; margin: 0 0 8px; font-size: 22px;">Welcome to the pack! 🐾</h2>
          <p style="color: #555; font-size: 15px; line-height: 1.6; margin: 0 0 20px;">
            Thanks for joining our newsletter. Here is a welcome perk for your first order:
          </p>

          <!-- Perk Card -->
          <div style="background: linear-gradient(135deg, #fef3e2, #fde8c8); border: 2px solid #D4B28C; border-radius: 16px; padding: 24px; text-align: center; margin-bottom: 24px;">
            <p style="color: #92600a; font-size: 14px; margin: 0 0 8px;">WELCOME PERK</p>
            <p style="font-size: 28px; font-weight: 700; color: #1f2e44; letter-spacing: 3px; margin: 0 0 8px;">10% OFF</p>
            <p style="color: #92600a; font-size: 13px; margin: 0;">your first order of $50 or more</p>
          </div>

          <p style="color: #555; font-size: 15px; line-height: 1.6; margin: 0 0 24px;">
            <strong style="color: #1f2e44;">No code needed.</strong> Create your free PawLL account and the discount is applied automatically at checkout on your first order. Orders of $35 or more ship free.
          </p>

          <!-- CTA Button -->
          <div style="text-align: center; margin-bottom: 32px;">
            <a href="${shopUrl}/shop" style="display: inline-block; background: #1f2e44; color: #fff; padding: 14px 36px; border-radius: 10px; text-decoration: none; font-weight: 700; font-size: 16px;">
              Start Shopping
            </a>
          </div>

          <!-- What to Expect -->
          <div style="border-top: 1px solid #ececec; padding-top: 20px; margin-bottom: 20px;">
            <h3 style="color: #1f2e44; font-size: 16px; margin: 0 0 8px;">As a subscriber, you'll get:</h3>
            <ul style="color: #555; font-size: 14px; line-height: 2; padding-left: 20px; margin: 0;">
              <li>Early access to new product drops</li>
              <li>Exclusive deals and promotions</li>
              <li>Pet care tips and tricks</li>
              <li>First look at limited drops</li>
            </ul>
          </div>

          <!-- Social -->
          <div style="text-align: center; padding: 16px 0; border-top: 1px solid #ececec;">
            <p style="color: #888; font-size: 13px; margin: 0 0 8px;">Follow us for more pet content!</p>
            <a href="https://instagram.com/pawllpet" style="color: #D4B28C; text-decoration: none; margin: 0 8px; font-size: 14px;">Instagram</a>
            <a href="https://tiktok.com/@pawllpet" style="color: #D4B28C; text-decoration: none; margin: 0 8px; font-size: 14px;">TikTok</a>
          </div>
        </div>

        <!-- Footer -->
        <div style="background: #1f2e44; padding: 16px 32px; text-align: center;">
          <p style="color: #888; font-size: 12px; margin: 0;">
            PawLL Pet | Premium pet essentials with collectible drop energy
          </p>
          <p style="color: #666; font-size: 11px; margin: 6px 0 0;">
            <a href="${shopUrl}/privacy-policy" style="color: #888; text-decoration: none;">Privacy</a> &nbsp;|&nbsp;
            <a href="${shopUrl}/terms-conditions" style="color: #888; text-decoration: none;">Terms</a> &nbsp;|&nbsp;
            <a href="${shopUrl}" style="color: #888; text-decoration: none;">pawllpet.com</a>
          </p>
        </div>
      </div>
    `,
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

  const itemRows = order.items.map(i =>
    `<tr>
      <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0; font-size: 14px; color: #333;">${i.name}</td>
      <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0; font-size: 14px; color: #555; text-align: center;">${i.quantity}</td>
      <td style="padding: 8px 0; border-bottom: 1px solid #f0f0f0; font-size: 14px; color: #333; text-align: right;">$${(i.price * i.quantity).toFixed(2)}</td>
    </tr>`
  ).join('')

  await deliver(client, 'sendOrderConfirmationEmail', {
    from: `${process.env.EMAIL_FROM_NAME || 'PawLL Pet'} <${process.env.EMAIL_FROM || 'noreply@pawllpet.com'}>`,
    to: email,
    subject: `Order Confirmed #${shortId} 🎉`,
    html: `
      <div style="font-family: 'Helvetica Neue', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #fffdf8;">
        <!-- Header -->
        <div style="background: #1f2e44; padding: 24px 32px; text-align: center;">
          <h1 style="color: #D4B28C; margin: 0; font-size: 24px; letter-spacing: 1px;">PawLL Pet</h1>
          <p style="color: #e5e7eb; margin: 6px 0 0; font-size: 13px;">Premium Pet Essentials</p>
        </div>

        <!-- Body -->
        <div style="padding: 32px;">
          <h2 style="color: #1f2e44; margin: 0 0 8px; font-size: 22px;">Thank you, ${name}!</h2>
          <p style="color: #555; font-size: 15px; line-height: 1.6; margin: 0 0 20px;">
            Thanks for your order <strong>#${shortId}</strong>! We're preparing it now and will email you a tracking number within <strong>3 business days</strong>.
          </p>

          <!-- Order Items -->
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
            <thead>
              <tr style="border-bottom: 2px solid #D4B28C;">
                <th style="text-align: left; padding: 8px 0; font-size: 13px; color: #888;">Item</th>
                <th style="text-align: center; padding: 8px 0; font-size: 13px; color: #888;">Qty</th>
                <th style="text-align: right; padding: 8px 0; font-size: 13px; color: #888;">Price</th>
              </tr>
            </thead>
            <tbody>${itemRows}</tbody>
          </table>

          <!-- Totals -->
          <div style="background: #f8f6f2; border-radius: 10px; padding: 16px; margin-bottom: 24px;">
            <div style="display: flex; justify-content: space-between; font-size: 14px; color: #555; margin-bottom: 6px;">
              <span>Subtotal</span><span>$${order.subtotal.toFixed(2)}</span>
            </div>
            <div style="display: flex; justify-content: space-between; font-size: 14px; color: #555; margin-bottom: 6px;">
              <span>Shipping</span><span>${order.shipping === 0 ? 'FREE' : '$' + order.shipping.toFixed(2)}</span>
            </div>
            <div style="display: flex; justify-content: space-between; font-size: 14px; color: #555; margin-bottom: 6px;">
              <span>Tax</span><span>$${order.tax.toFixed(2)}</span>
            </div>
            ${order.discountAmount && order.discountAmount > 0 ? `
            <div style="display: flex; justify-content: space-between; font-size: 14px; color: #2e7d32; margin-bottom: 6px;">
              <span>Discount${order.discountCode ? ` (${order.discountCode})` : ''}</span><span>-$${order.discountAmount.toFixed(2)}</span>
            </div>
            ` : ''}
            <div style="display: flex; justify-content: space-between; font-size: 16px; font-weight: 700; color: #1f2e44; border-top: 1px solid #ddd; padding-top: 10px; margin-top: 6px;">
              <span>Total</span><span>$${order.total.toFixed(2)}</span>
            </div>
          </div>

          <!-- Shipping Address -->
          <div style="margin-bottom: 24px;">
            <h3 style="color: #1f2e44; font-size: 15px; margin: 0 0 8px;">Shipping To</h3>
            <p style="color: #555; font-size: 14px; line-height: 1.6; margin: 0;">
              ${addr.fullName || name}<br/>
              ${addr.street || ''}${addr.street2 ? ', ' + addr.street2 : ''}<br/>
              ${addr.city || ''}, ${addr.state || ''} ${addr.zip || ''}
            </p>
          </div>

          <!-- CTA -->
          <div style="text-align: center; margin-bottom: 32px;">
            <a href="${shopUrl}/account" style="display: inline-block; background: #1f2e44; color: #fff; padding: 14px 36px; border-radius: 10px; text-decoration: none; font-weight: 700; font-size: 16px;">
              View Order Status
            </a>
          </div>

          <p style="color: #888; font-size: 13px; text-align: center;">
            📦 You'll receive a separate email with your tracking number within 3 business days.<br/>
            Questions? Contact us at <a href="${SUPPORT_URL}" style="color: #D4B28C;">${SUPPORT_LABEL}</a>
          </p>
        </div>

        <!-- Footer -->
        <div style="background: #1f2e44; padding: 16px 32px; text-align: center;">
          <p style="color: #888; font-size: 12px; margin: 0;">
            PawLL Pet | Premium pet essentials with collectible drop energy
          </p>
          <p style="color: #666; font-size: 11px; margin: 6px 0 0;">
            <a href="${shopUrl}/privacy-policy" style="color: #888; text-decoration: none;">Privacy</a> &nbsp;|&nbsp;
            <a href="${shopUrl}/terms-conditions" style="color: #888; text-decoration: none;">Terms</a> &nbsp;|&nbsp;
            <a href="${shopUrl}" style="color: #888; text-decoration: none;">pawllpet.com</a>
          </p>
        </div>
      </div>
    `,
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
      <td style="padding: 6px 8px; border-bottom: 1px solid #eee; font-size: 14px;">${i.name}</td>
      <td style="padding: 6px 8px; border-bottom: 1px solid #eee; font-size: 14px; text-align: center;">${i.quantity}</td>
      <td style="padding: 6px 8px; border-bottom: 1px solid #eee; font-size: 14px; text-align: right;">$${(i.price * i.quantity).toFixed(2)}</td>
    </tr>`
  ).join('')

  await deliver(client, 'sendAdminOrderNotificationEmail', {
    from: `${process.env.EMAIL_FROM_NAME || 'PawLL Pet'} <${process.env.EMAIL_FROM || 'noreply@pawllpet.com'}>`,
    to: adminEmail,
    subject: `🛒 New Order #${shortId} — $${order.total.toFixed(2)} from ${order.customerName}`,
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
            ${order.customerName}<br/>
            <a href="mailto:${order.customerEmail}" style="color: #D4B28C;">${order.customerEmail}</a>
          </p>

          <h3 style="color: #1f2e44; font-size: 14px; margin: 16px 0 6px;">Ship To</h3>
          <p style="margin: 0; font-size: 14px; color: #333;">
            ${addr.fullName || order.customerName}<br/>
            ${addr.street || ''}${addr.street2 ? ', ' + addr.street2 : ''}<br/>
            ${addr.city || ''}, ${addr.state || ''} ${addr.zip || ''}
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
            ${order.discountAmount && order.discountAmount > 0 ? `<div style="color: #2e7d32;">Discount${order.discountCode ? ` (${order.discountCode})` : ''}: -$${order.discountAmount.toFixed(2)}</div>` : ''}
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

  const itemList = order.items.map(i =>
    `<li style="margin-bottom: 4px;">${i.name} <span style="color: #888;">× ${i.quantity}</span></li>`
  ).join('')

  await deliver(client, 'sendOrderShippedEmail', {
    from: `${process.env.EMAIL_FROM_NAME || 'PawLL Pet'} <${process.env.EMAIL_FROM || 'noreply@pawllpet.com'}>`,
    to: email,
    subject: `Your PawLL order #${shortId} is on the way! 📦`,
    html: `
      <div style="font-family: 'Helvetica Neue', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #fffdf8;">
        <!-- Header -->
        <div style="background: #1f2e44; padding: 24px 32px; text-align: center;">
          <h1 style="color: #D4B28C; margin: 0; font-size: 24px; letter-spacing: 1px;">PawLL Pet</h1>
          <p style="color: #e5e7eb; margin: 6px 0 0; font-size: 13px;">Premium Pet Essentials</p>
        </div>

        <!-- Body -->
        <div style="padding: 32px;">
          <h2 style="color: #1f2e44; margin: 0 0 8px; font-size: 22px;">Your order is on the way! 📦</h2>
          <p style="color: #555; font-size: 15px; line-height: 1.6; margin: 0 0 24px;">
            Hi ${name}, great news — your order <strong>#${shortId}</strong> just shipped! Use the tracking number below to follow it to your door.
          </p>

          <!-- Tracking Card -->
          <div style="background: linear-gradient(135deg, #fef3e2, #fde8c8); border: 2px solid #D4B28C; border-radius: 16px; padding: 24px; text-align: center; margin-bottom: 24px;">
            <p style="color: #92600a; font-size: 13px; margin: 0 0 8px; letter-spacing: 1px;">YOUR TRACKING NUMBER</p>
            <p style="font-size: 22px; font-weight: 700; color: #1f2e44; letter-spacing: 2px; margin: 0; word-break: break-all;">${order.trackingNumber}</p>
          </div>

          <!-- Items shipped -->
          <h3 style="color: #1f2e44; font-size: 15px; margin: 16px 0 8px;">What's in this shipment</h3>
          <ul style="color: #555; font-size: 14px; line-height: 1.8; padding-left: 20px; margin: 0 0 24px;">
            ${itemList}
          </ul>

          <!-- CTA -->
          <div style="text-align: center; margin-bottom: 32px;">
            <a href="${shopUrl}/account" style="display: inline-block; background: #1f2e44; color: #fff; padding: 14px 36px; border-radius: 10px; text-decoration: none; font-weight: 700; font-size: 16px;">
              View Order Details
            </a>
          </div>

          <p style="color: #888; font-size: 13px; text-align: center;">
            Questions about your delivery? Contact us at <a href="${SUPPORT_URL}" style="color: #D4B28C;">${SUPPORT_LABEL}</a>
          </p>
        </div>

        <!-- Footer -->
        <div style="background: #1f2e44; padding: 16px 32px; text-align: center;">
          <p style="color: #888; font-size: 12px; margin: 0;">
            PawLL Pet | Premium pet essentials with collectible drop energy
          </p>
          <p style="color: #666; font-size: 11px; margin: 6px 0 0;">
            <a href="${shopUrl}/privacy-policy" style="color: #888; text-decoration: none;">Privacy</a> &nbsp;|&nbsp;
            <a href="${shopUrl}/terms-conditions" style="color: #888; text-decoration: none;">Terms</a> &nbsp;|&nbsp;
            <a href="${shopUrl}" style="color: #888; text-decoration: none;">pawllpet.com</a>
          </p>
        </div>
      </div>
    `,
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
    subject: `Cancellation Request - Order #${shortId} from ${payload.customerName}`,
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
            <div style="font-size: 12px; color: #888; margin-top: 4px;">Status when requested: <strong>${payload.orderStatus}</strong> &nbsp;|&nbsp; Total: $${payload.orderTotal.toFixed(2)}</div>
          </div>

          <h3 style="color: #1f2e44; font-size: 14px; margin: 16px 0 6px;">Customer</h3>
          <p style="margin: 0; font-size: 14px; color: #333;">
            ${payload.customerName}<br/>
            <a href="mailto:${payload.customerEmail}" style="color: #D4B28C;">${payload.customerEmail}</a>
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
    html: `
      <div style="font-family: 'Helvetica Neue', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #fffdf8;">
        <div style="background: #1f2e44; padding: 24px 32px; text-align: center;">
          <h1 style="color: #D4B28C; margin: 0; font-size: 24px; letter-spacing: 1px;">PawLL Pet</h1>
          <p style="color: #e5e7eb; margin: 6px 0 0; font-size: 13px;">Premium Pet Essentials</p>
        </div>

        <div style="padding: 32px;">
          <h2 style="color: #1f2e44; margin: 0 0 8px; font-size: 22px;">${r.title}</h2>
          <p style="color: #555; font-size: 15px; line-height: 1.6; margin: 0 0 20px;">
            Hi ${name}, we've processed your cancellation request for order <strong>#${shortId}</strong>.
          </p>

          <div style="background: #f8f6f2; border-radius: 10px; padding: 16px; margin-bottom: 20px; font-size: 14px; color: #333; line-height: 1.6;">
            ${r.body}
          </div>

          ${payload.adminNote ? `
          <h3 style="color: #1f2e44; font-size: 14px; margin: 20px 0 6px;">Note from our team</h3>
          <div style="background: #fffaf0; border-left: 4px solid #D4B28C; padding: 12px 16px; font-size: 14px; color: #333; line-height: 1.6; white-space: pre-wrap;">${escapeHtml(payload.adminNote)}</div>
          ` : ''}

          <div style="text-align: center; margin: 32px 0;">
            <a href="${shopUrl}/account#orders" style="display: inline-block; background: #1f2e44; color: #fff; padding: 14px 36px; border-radius: 10px; text-decoration: none; font-weight: 700; font-size: 16px;">
              View My Orders
            </a>
          </div>

          <p style="color: #888; font-size: 13px; text-align: center; margin-top: 24px;">
            Questions? Contact us at <a href="${SUPPORT_URL}" style="color: #D4B28C;">${SUPPORT_LABEL}</a>
          </p>
        </div>

        <div style="background: #1f2e44; padding: 16px 32px; text-align: center;">
          <p style="color: #888; font-size: 12px; margin: 0;">
            PawLL Pet | Premium pet essentials with collectible drop energy
          </p>
        </div>
      </div>
    `,
  })
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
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
    subject: 'Your Free Gift is Waiting! 🎁',
    html: `
      <div style="font-family: 'Helvetica Neue', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #fffdf8;">
        <!-- Header -->
        <div style="background: #1f2e44; padding: 24px 32px; text-align: center;">
          <h1 style="color: #D4B28C; margin: 0; font-size: 24px; letter-spacing: 1px;">PawLL Pet</h1>
          <p style="color: #e5e7eb; margin: 6px 0 0; font-size: 13px;">Premium Pet Essentials</p>
        </div>

        <!-- Body -->
        <div style="padding: 32px;">
          <h2 style="color: #1f2e44; margin: 0 0 8px; font-size: 22px;">Hi ${name}! 🎉</h2>
          <p style="color: #555; font-size: 15px; line-height: 1.6; margin: 0 0 20px;">
            Thanks for completing our Pet Quiz! We've added a special free gift to your cart:
          </p>

          <!-- Gift Card -->
          <div style="background: linear-gradient(135deg, #fef3e2, #fde8c8); border: 2px solid #D4B28C; border-radius: 16px; padding: 20px; text-align: center; margin-bottom: 24px;">
            <p style="font-size: 32px; margin: 0;">🎁</p>
            <h3 style="color: #1f2e44; margin: 8px 0 4px; font-size: 18px;">${giftName}</h3>
            <p style="color: #92600a; font-size: 14px; margin: 0;">FREE with any purchase of $10 or more</p>
          </div>

          <p style="color: #555; font-size: 15px; line-height: 1.6; margin: 0 0 24px;">
            Your gift is already in your cart! Just add $10+ of products you love, and it's yours — completely free.
          </p>

          <!-- CTA Button -->
          <div style="text-align: center; margin-bottom: 32px;">
            <a href="${shopUrl}/shop" style="display: inline-block; background: #1f2e44; color: #fff; padding: 14px 36px; border-radius: 10px; text-decoration: none; font-weight: 700; font-size: 16px;">
              Shop Now & Claim Your Gift
            </a>
          </div>

          <!-- Recommendations -->
          <div style="border-top: 1px solid #ececec; padding-top: 20px; margin-bottom: 20px;">
            <h3 style="color: #1f2e44; font-size: 16px; margin: 0 0 8px;">Based on your quiz results, we recommend:</h3>
            <ul style="color: #555; font-size: 14px; line-height: 2; padding-left: 20px; margin: 0;">
              <li>Cozy beds & caves for rest time</li>
              <li>Fun toys to keep your pet active</li>
              <li>Collars & leashes for stylish walks</li>
              <li>Waste bags & holders for cleaner outings</li>
            </ul>
          </div>

          <!-- Social -->
          <div style="text-align: center; padding: 16px 0; border-top: 1px solid #ececec;">
            <p style="color: #888; font-size: 13px; margin: 0 0 8px;">Follow us for more pet content!</p>
            <a href="https://instagram.com/pawllpet" style="color: #D4B28C; text-decoration: none; margin: 0 8px; font-size: 14px;">Instagram</a>
            <a href="https://tiktok.com/@pawllpet" style="color: #D4B28C; text-decoration: none; margin: 0 8px; font-size: 14px;">TikTok</a>
          </div>
        </div>

        <!-- Footer -->
        <div style="background: #1f2e44; padding: 16px 32px; text-align: center;">
          <p style="color: #888; font-size: 12px; margin: 0;">
            PawLL Pet | Premium pet essentials with collectible drop energy
          </p>
          <p style="color: #666; font-size: 11px; margin: 6px 0 0;">
            <a href="${shopUrl}/privacy-policy" style="color: #888; text-decoration: none;">Privacy</a> &nbsp;|&nbsp;
            <a href="${shopUrl}/terms-conditions" style="color: #888; text-decoration: none;">Terms</a> &nbsp;|&nbsp;
            <a href="${shopUrl}" style="color: #888; text-decoration: none;">pawllpet.com</a>
          </p>
        </div>
      </div>
    `,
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
    html: `
      <div style="font-family: 'Helvetica Neue', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #fffdf8;">
        <div style="background: #1f2e44; padding: 24px 32px; text-align: center;">
          <h1 style="color: #D4B28C; margin: 0; font-size: 24px; letter-spacing: 1px;">PawLL Pet</h1>
          <p style="color: #e5e7eb; margin: 6px 0 0; font-size: 13px;">Your order is on the way</p>
        </div>
        <div style="padding: 32px;">
          <h2 style="color: #1f2e44; margin: 0 0 8px; font-size: 22px;">Hi ${name},</h2>
          <p style="color: #555; font-size: 15px; line-height: 1.6; margin: 0 0 20px;">
            Good news — order <strong>#${shortId}</strong> has shipped via <strong>${carrierUpper}</strong>.
          </p>

          <div style="background: #f8f6f2; border-radius: 10px; padding: 20px; margin-bottom: 24px;">
            <div style="font-size: 13px; color: #888; margin-bottom: 6px;">Tracking number</div>
            <div style="font-size: 18px; color: #1f2e44; font-weight: 600; font-family: 'Courier New', monospace; letter-spacing: 1px;">
              ${data.trackingNumber}
            </div>
            ${data.estimatedDelivery ? `<div style="font-size: 13px; color: #555; margin-top: 10px;">Estimated delivery: <strong>${data.estimatedDelivery}</strong></div>` : ''}
          </div>

          <div style="text-align: center; margin-bottom: 24px;">
            <a href="${data.trackingUrl}" style="display: inline-block; background: #D4B28C; color: #1f2e44; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 14px;">
              Track Package →
            </a>
          </div>

          <p style="color: #888; font-size: 13px; line-height: 1.6; text-align: center;">
            Questions? Contact us at <a href="${SUPPORT_URL}" style="color: #1f2e44;">${SUPPORT_LABEL}</a>.
          </p>
        </div>
        <div style="background: #1f2e44; padding: 16px 32px; text-align: center;">
          <p style="color: #888; font-size: 12px; margin: 0;">PawLL Pet | Premium pet essentials</p>
          <p style="color: #666; font-size: 11px; margin: 6px 0 0;">
            <a href="${shopUrl}" style="color: #888; text-decoration: none;">pawllpet.com</a>
          </p>
        </div>
      </div>
    `,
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
  // A subject is a single line.
  const subjectName = msg.name.replace(/[\r\n]+/g, ' ')

  await deliver(client, 'sendContactFormEmail', {
    from: `${process.env.EMAIL_FROM_NAME || 'PawLL Pet'} <${process.env.EMAIL_FROM || 'noreply@pawllpet.com'}>`,
    to: adminEmail,
    reply_to: msg.email,
    subject: `Contact form: ${topic} — ${subjectName}`,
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
