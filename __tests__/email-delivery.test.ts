/**
 * lib/email.ts against a mocked Resend client: what each message says, where
 * it goes, and what happens when Resend rejects the send.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mockSend = vi.fn()

vi.mock('resend', () => ({
  Resend: class {
    emails = { send: (...args: unknown[]) => mockSend(...args) }
  },
}))

// Import AFTER mocking
import {
  sendAdminCancellationRequestEmail,
  sendAdminOrderNotificationEmail,
  sendContactFormEmail,
  sendFirstOrderPerkEmail,
  sendNewsletterWelcomeEmail,
  sendOrderCancellationResultEmail,
  sendOrderConfirmationEmail,
  sendOrderShippedEmail,
  sendPasswordResetEmail,
  sendQuizGiftEmail,
  sendShippingNotificationEmail,
  sendVerificationEmail,
} from '@/lib/email'

const REJECTED = { data: null, error: { name: 'validation_error', message: 'The pawllpet.com domain is not verified' } }

let errorLog: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  mockSend.mockReset()
  mockSend.mockResolvedValue({ data: { id: 'email_1' }, error: null })
  vi.stubEnv('RESEND_API_KEY', 're_test')
  vi.stubEnv('ADMIN_EMAIL', 'owner@example.com')
  errorLog = vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllEnvs()
  errorLog.mockRestore()
})

const lastPayload = () => mockSend.mock.calls[mockSend.mock.calls.length - 1][0] as Record<string, string>

describe('sendContactFormEmail', () => {
  const message = { name: 'Jane Doe', email: 'jane@example.com', topic: 'return', message: 'The collar arrived damaged.' }

  it('goes to the store inbox with the customer as Reply-To', async () => {
    await sendContactFormEmail(message)
    const payload = lastPayload()
    expect(payload.to).toBe('owner@example.com')
    expect(payload.replyTo).toBe('jane@example.com')
    expect(payload.subject).toBe('Contact form: Returns & exchanges — Jane Doe')
    expect(payload.html).toContain('The collar arrived damaged.')
  })

  it('escapes HTML in everything the customer typed', async () => {
    await sendContactFormEmail({ ...message, name: '<b>Jane</b>', message: '<script>alert(1)</script>' })
    const { html } = lastPayload()
    expect(html).not.toContain('<script>')
    expect(html).not.toContain('<b>Jane</b>')
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
  })

  it('keeps the subject on one line', async () => {
    await sendContactFormEmail({ ...message, name: 'Jane\r\nBcc: someone@example.com' })
    expect(lastPayload().subject).not.toMatch(/[\r\n]/)
  })

  it('throws when Resend rejects the send, so the form can say so', async () => {
    mockSend.mockResolvedValue(REJECTED)
    await expect(sendContactFormEmail(message)).rejects.toThrow(/not sent/i)
  })

  it('throws without sending when the store inbox is not configured', async () => {
    vi.stubEnv('ADMIN_EMAIL', '')
    await expect(sendContactFormEmail(message)).rejects.toThrow(/not configured/i)
    expect(mockSend).not.toHaveBeenCalled()
  })
})

describe('sendNewsletterWelcomeEmail', () => {
  it('offers the automatic first-order discount and no promo code', async () => {
    await sendNewsletterWelcomeEmail('subscriber@example.com')
    const { to, subject, html } = lastPayload()
    expect(to).toBe('subscriber@example.com')
    expect(subject).toContain('10% off your first order')
    expect(html).toContain('10% OFF')
    expect(html).toContain('$50')
    expect(html).toContain('No code needed')
    // The grand-opening code expired on 2026-05-31.
    expect(html).not.toMatch(/GRAND25|25%|discount code/i)
  })

  it('throws when Resend rejects the send', async () => {
    mockSend.mockResolvedValue(REJECTED)
    await expect(sendNewsletterWelcomeEmail('subscriber@example.com')).rejects.toThrow(/not sent/i)
  })
})

describe('customer emails', () => {
  it('point at the contact form rather than a mailbox that cannot receive mail', async () => {
    await sendShippingNotificationEmail('customer@example.com', 'Jane', {
      orderId: 'order_12345678',
      carrier: 'usps',
      trackingNumber: '9400100000000000000000',
      trackingUrl: 'https://tools.usps.com/go/TrackConfirmAction?tLabels=9400100000000000000000',
    })
    const { html } = lastPayload()
    expect(html).toContain('https://pawllpet.com/contact')
    expect(html).not.toContain('support@pawllpet.com')
    expect(html).not.toMatch(/reply to this email/i)
  })
})

describe('the look of customer emails', () => {
  const to = 'customer@example.com'
  const orderId = 'order_12345678'
  const order = {
    orderId,
    items: [{ name: 'Rope Ball', quantity: 2, price: 8 }],
    subtotal: 16,
    shipping: 5.34,
    tax: 0.96,
    discountAmount: 1.6,
    discountCode: 'PAWS',
    total: 20.7,
    shippingAddress: { fullName: 'Jane Doe', street: '1 Main St', city: 'Arlington', state: 'VA', zip: '22202' },
  }

  it.each<[string, () => Promise<void>]>([
    ['verification', () => sendVerificationEmail(to, 'Jane', '123456')],
    ['password reset', () => sendPasswordResetEmail(to, 'Jane', 'token')],
    ['first-order welcome', () => sendFirstOrderPerkEmail(to, 'Jane', 'welcome')],
    ['first-order reminder', () => sendFirstOrderPerkEmail(to, 'Jane', 'reminder')],
    ['newsletter welcome', () => sendNewsletterWelcomeEmail(to)],
    ['order confirmation', () => sendOrderConfirmationEmail(to, 'Jane', order)],
    ['order shipped', () => sendOrderShippedEmail(to, 'Jane', { orderId, trackingNumber: '9400', items: order.items })],
    ['shipping notification', () => sendShippingNotificationEmail(to, 'Jane', { orderId, carrier: 'usps', trackingNumber: '9400', trackingUrl: 'https://example.com/t' })],
    ['cancellation result', () => sendOrderCancellationResultEmail(to, 'Jane', { orderId, resolution: 'full_refund', refundAmount: 20.7, adminNote: 'Sorry.', orderTotal: 20.7 })],
    ['quiz gift', () => sendQuizGiftEmail(to, 'Jane', 'Rope Ball')],
  ])('%s: storefront palette, no emoji, nothing Outlook cannot lay out', async (_name, send) => {
    await send()
    const { subject, html } = lastPayload()
    expect(html).toContain('/brand/email-logo-colour.png')
    expect(html).toContain('Love for every paw.')
    // the old navy and gold
    expect(html).not.toMatch(/#1f2e44|#D4B28C/i)
    expect(html).not.toMatch(/gradient\(|display:\s*flex/i)
    expect(subject + html).not.toMatch(/\p{Extended_Pictographic}/u)
    expect(html).not.toMatch(/undefined|\[object/)
  })

  it('the order confirmation shows every amount', async () => {
    await sendOrderConfirmationEmail(to, 'Jane', order)
    const text = lastPayload().html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
    expect(text).toContain('Rope Ball 2 $16.00')
    expect(text).toContain('Subtotal $16.00 Shipping $5.34 Tax $0.96 Discount (PAWS) -$1.60 Total $20.70')
    expect(text).toContain('Jane Doe 1 Main St Arlington, VA 22202')
  })

  it('leaves the discount line out when there is none, and says FREE for free shipping', async () => {
    await sendOrderConfirmationEmail(to, 'Jane', { ...order, discountAmount: 0, discountCode: null, shipping: 0 })
    const { html } = lastPayload()
    expect(html).not.toContain('Discount')
    expect(html).toContain('FREE')
  })
})

describe('values typed by people', () => {
  const to = 'customer@example.com'
  const orderId = 'order_12345678'
  const LINK = '<a href="https://evil.example">x</a>'

  // Every slot a customer, an admin or a carrier can fill holds the same value.
  const order = (v: string) => ({
    orderId,
    items: [{ name: v, quantity: 2, price: 8 }],
    subtotal: 16,
    shipping: 5.34,
    tax: 0.96,
    discountAmount: 1.6,
    discountCode: v,
    total: 20.7,
    shippingAddress: { fullName: v, street: v, street2: v, city: v, state: v, zip: v },
  })

  const everyEmail: [string, (v: string) => Promise<void>][] = [
    ['verification', (v) => sendVerificationEmail(to, v, '123456')],
    ['password reset', (v) => sendPasswordResetEmail(to, v, v)],
    ['first-order welcome', (v) => sendFirstOrderPerkEmail(to, v, 'welcome')],
    ['first-order reminder', (v) => sendFirstOrderPerkEmail(to, v, 'reminder')],
    ['order confirmation', (v) => sendOrderConfirmationEmail(to, v, order(v))],
    ['admin order notification', (v) => sendAdminOrderNotificationEmail({ ...order(v), customerName: v, customerEmail: v })],
    ['order shipped', (v) => sendOrderShippedEmail(to, v, { orderId, trackingNumber: v, items: order(v).items })],
    ['shipping notification', (v) => sendShippingNotificationEmail(to, v, { orderId, carrier: v, trackingNumber: v, trackingUrl: 'https://example.com/t', estimatedDelivery: v })],
    ['admin cancellation request', (v) => sendAdminCancellationRequestEmail({ orderId, customerName: v, customerEmail: v, orderStatus: v, orderTotal: 20.7, reason: v })],
    ['cancellation result', (v) => sendOrderCancellationResultEmail(to, v, { orderId, resolution: 'full_refund', refundAmount: 20.7, adminNote: v, orderTotal: 20.7 })],
    ['quiz gift', (v) => sendQuizGiftEmail(to, v, v)],
    ['contact form', (v) => sendContactFormEmail({ name: v, email: v, topic: v, message: v })],
  ]

  // Read the message the way a mail client does: parsed, entities decoded.
  const parsed = () => new DOMParser().parseFromString(lastPayload().html, 'text/html')
  const linkTargets = () => Array.from(parsed().querySelectorAll('a'), (a) => a.href.toLowerCase())

  it.each(everyEmail)('%s: a link in a name stays plain text', async (_name, send) => {
    await send('Jane')
    const expectedLinks = linkTargets().length

    // The second one also tries to close the attribute it might sit in.
    for (const typed of [LINK, `">${LINK}`]) {
      await send(typed)
      expect(lastPayload().html).not.toMatch(/<a href="https:\/\/evil\.example"/i)
      expect(linkTargets().filter((href) => href.startsWith('https://evil.example'))).toEqual([])
      expect(linkTargets()).toHaveLength(expectedLinks)
      expect(parsed().body.textContent).toContain(typed)
    }
  })

  it.each(everyEmail)("%s: O'Brien reads as O'Brien", async (_name, send) => {
    for (const typed of ["O'Brien", 'Anne-Marie & Søren', '李小龙']) {
      await send(typed)
      const text = parsed().body.textContent
      expect(text).toContain(typed)
      // escaped twice, a reader would see the entity itself
      expect(text).not.toMatch(/&(#39|amp|lt|gt|quot);/i)
    }
  })

  it('keeps a tracking link whole, and inside its attribute', async () => {
    const send = (trackingUrl: string) =>
      sendShippingNotificationEmail(to, 'Jane', { orderId, carrier: 'usps', trackingNumber: '9400', trackingUrl })
    const trackLink = () =>
      Array.from(parsed().querySelectorAll('a')).find((a) => a.textContent?.includes('Track Package'))?.getAttribute('href')

    for (const url of ['https://example.com/t?a=1&copy=2', `https://example.com/t">${LINK}`]) {
      await send(url)
      expect(trackLink()).toBe(url)
      expect(linkTargets().filter((href) => href.startsWith('https://evil.example'))).toEqual([])
    }
  })

  it('subjects are one plain-text line: no line breaks, no HTML entities', async () => {
    const customerName = "Pat O'Brien\r\nBcc: someone@example.com"

    await sendAdminOrderNotificationEmail({ ...order('Rope Ball'), customerName, customerEmail: to })
    expect(lastPayload().subject).toBe("🛒 New Order #12345678 — $20.70 from Pat O'Brien Bcc: someone@example.com")

    await sendAdminCancellationRequestEmail({ orderId, customerName, customerEmail: to, orderStatus: 'paid', orderTotal: 20.7, reason: 'Wrong size' })
    expect(lastPayload().subject).toBe("Cancellation Request - Order #12345678 from Pat O'Brien Bcc: someone@example.com")
  })

  // The address is a JSON column, so a ZIP code can come back as a number.
  it('still sends when the stored address holds a number', async () => {
    const shippingAddress = { ...order('Jane').shippingAddress, zip: 22202 as unknown as string }
    await sendOrderConfirmationEmail(to, 'Jane', { ...order('Jane'), shippingAddress })
    expect(parsed().body.textContent).toContain('22202')
  })
})

describe('cancellation emails', () => {
  it('tell the admin that confirming in the admin sends the refund — not to refund by hand in Stripe', async () => {
    await sendAdminCancellationRequestEmail({
      orderId: 'order_12345678',
      customerName: 'Jane Doe',
      customerEmail: 'jane@example.com',
      orderStatus: 'paid',
      orderTotal: 34.98,
      reason: 'Ordered the wrong size',
    })
    const payload = lastPayload()
    expect(payload.to).toBe('owner@example.com')
    expect(payload.html).toContain('Confirming the cancellation in the admin sends the refund (if any) through Stripe.')
    expect(payload.html).toContain('Do not refund it again in the Stripe Dashboard.')
    // the old wording asked for a second, manual refund on top of the automatic one
    expect(payload.html).not.toMatch(/must be issued manually/i)
  })

  it('show the customer the message written for them, and no note section when there is none', async () => {
    const result = { orderId: 'order_12345678', resolution: 'full_refund', refundAmount: 34.98, orderTotal: 34.98 }

    await sendOrderCancellationResultEmail('jane@example.com', 'Jane', { ...result, adminNote: 'Sorry for the wait.' })
    expect(lastPayload().html).toContain('Note from our team')
    expect(lastPayload().html).toContain('Sorry for the wait.')

    await sendOrderCancellationResultEmail('jane@example.com', 'Jane', { ...result, adminNote: null })
    expect(lastPayload().html).not.toContain('Note from our team')
  })

  it('keep the line breaks of the note and escape it', async () => {
    await sendOrderCancellationResultEmail('jane@example.com', 'Jane', {
      orderId: 'order_12345678', resolution: 'other', refundAmount: 0, orderTotal: 34.98, adminNote: 'Hi Jane,\r\n<b>Sorry</b>\nPawLL',
    })
    expect(lastPayload().html).toContain('Hi Jane,<br>&lt;b&gt;Sorry&lt;/b&gt;<br>PawLL')
  })

  // The message box in the admin form starts empty, so a refusal can go out
  // without one. The email must not then send the customer to a note that is
  // not there.
  it('only point the customer at "the note from our team below" when there is one', async () => {
    const refused = { orderId: 'order_12345678', resolution: 'no_action', refundAmount: 0, orderTotal: 34.98 }

    await sendOrderCancellationResultEmail('jane@example.com', 'Jane', { ...refused, adminNote: 'The order was delivered 45 days ago.' })
    expect(lastPayload().html).toContain('Please see the note from our team below for details.')
    expect(lastPayload().html).toContain('The order was delivered 45 days ago.')

    await sendOrderCancellationResultEmail('jane@example.com', 'Jane', { ...refused, adminNote: null })
    expect(lastPayload().html).not.toMatch(/note from our team/i)
    expect(lastPayload().html).toContain('please contact us using the link below')
    expect(lastPayload().html).toContain('https://pawllpet.com/contact')

    await sendOrderCancellationResultEmail('jane@example.com', 'Jane', { ...refused, resolution: 'other', adminNote: null })
    expect(lastPayload().html).not.toMatch(/note from our team/i)
    expect(lastPayload().html).toContain('please contact us using the link below')
  })
})

describe('a rejected send on a transactional email', () => {
  it('is logged under the sender name and does not throw', async () => {
    mockSend.mockResolvedValue(REJECTED)
    await expect(sendVerificationEmail('new@example.com', 'New User', '123456')).resolves.toBeUndefined()
    expect(errorLog).toHaveBeenCalledTimes(1)
    expect(String(errorLog.mock.calls[0][0])).toContain('sendVerificationEmail')
    expect(String(errorLog.mock.calls[0][0])).toContain('not verified')
  })

  it('logs nothing when the send is accepted', async () => {
    await sendVerificationEmail('new@example.com', 'New User', '123456')
    expect(errorLog).not.toHaveBeenCalled()
  })
})
