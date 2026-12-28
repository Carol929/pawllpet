// @vitest-environment node
/**
 * The name on an account, as accepted by POST /api/auth/register and
 * PATCH /api/auth/profile. Both use fullNameSchema, so they must agree.
 *
 * The database and the email sender are mocked at the module boundary.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { SignJWT } from 'jose'

const mockCreate = vi.fn()
const mockUpdate = vi.fn()
const mockSendVerificationEmail = vi.fn()

vi.mock('@/lib/db', () => ({
  prisma: {
    user: {
      findUnique: async () => null,
      create: (...args: unknown[]) => mockCreate(...args),
      update: (...args: unknown[]) => mockUpdate(...args),
    },
    emailVerificationToken: { create: async () => ({}) },
  },
}))

vi.mock('@/lib/email', () => ({
  sendVerificationEmail: (...args: unknown[]) => mockSendVerificationEmail(...args),
}))

// Import AFTER mocking
import { POST as register } from '@/app/api/auth/register/route'
import { PATCH as updateProfile } from '@/app/api/auth/profile/route'
import { getJwtSecret } from '@/lib/jwt'
import { FULL_NAME_MAX } from '@/lib/validations/user'

// The rate limiter keeps module-level counters, so every request uses its own IP.
let ipCounter = 0

const signUp = (fullName: string) =>
  register(
    new NextRequest('http://localhost/api/auth/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': `203.0.113.${++ipCounter}` },
      body: JSON.stringify({ fullName, email: 'new@example.com' }),
    }),
  )

const rename = async (fullName: string) => {
  const token = await new SignJWT({ userId: 'user_1' }).setProtectedHeader({ alg: 'HS256' }).sign(getJwtSecret())
  return updateProfile(
    new NextRequest('http://localhost/api/auth/profile', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie: `auth-token=${token}` },
      body: JSON.stringify({ fullName }),
    }),
  )
}

beforeEach(() => {
  vi.stubEnv('NEXTAUTH_SECRET', 'test-secret-for-full-name-validation')
  mockCreate.mockReset().mockImplementation(async ({ data }) => ({ id: 'user_1', ...data }))
  mockUpdate.mockReset().mockImplementation(async ({ data }) => ({ id: 'user_1', ...data }))
  mockSendVerificationEmail.mockReset()
})

afterEach(() => {
  vi.unstubAllEnvs()
})

const REAL_NAMES = ["Siobhán O'Brien", 'Anne-Marie Smith-Jones', '李小龙', 'X', 'a'.repeat(FULL_NAME_MAX)]

describe('full name', () => {
  it.each(REAL_NAMES)('registration keeps %s as typed', async (name) => {
    expect((await signUp(name)).status).toBe(201)
    expect(mockCreate.mock.calls[0][0].data.fullName).toBe(name)
  })

  it.each(REAL_NAMES)('a profile update keeps %s as typed', async (name) => {
    expect((await rename(name)).status).toBe(200)
    expect(mockUpdate.mock.calls[0][0].data.fullName).toBe(name)
  })

  // The address is not confirmed yet, so its owner may not be the one who typed
  // the name. Mail apps link a bare web address, which escaping cannot prevent.
  it('is not passed to the verification email', async () => {
    await signUp('visit evil.example')
    expect(mockSendVerificationEmail).toHaveBeenCalledTimes(1)
    expect(mockSendVerificationEmail.mock.calls[0]).toEqual(['new@example.com', expect.stringMatching(/^\d{6}$/)])
  })

  it.each([['empty', ''], ['too long', 'a'.repeat(FULL_NAME_MAX + 1)]])(
    'both refuse a name that is %s, and nothing is saved or sent',
    async (_case, name) => {
      expect((await signUp(name)).status).toBe(400)
      expect((await rename(name)).status).toBe(400)
      expect(mockCreate).not.toHaveBeenCalled()
      expect(mockUpdate).not.toHaveBeenCalled()
      expect(mockSendVerificationEmail).not.toHaveBeenCalled()
    },
  )
})
