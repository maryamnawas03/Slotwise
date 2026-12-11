import {
  loginInputSchema,
  signupInputSchema,
  type LoginInput,
  type Session,
  type SignupInput,
} from '@/api/contract'
import { transaction, type Database, type StoredUser } from '../db'
import { hashPassword } from '../password'
import { ProblemError, route } from '../http'

const currencyByZone: Record<string, string> = {
  'Asia/Colombo': 'LKR',
  'Asia/Kolkata': 'INR',
  'Asia/Dubai': 'AED',
  'Asia/Singapore': 'SGD',
  'Australia/Sydney': 'AUD',
  'Europe/London': 'GBP',
}

function currencyFor(timeZone: string) {
  return currencyByZone[timeZone] ?? (timeZone.startsWith('Europe/') ? 'EUR' : 'USD')
}

function startSession(db: Database, user: StoredUser): Session {
  const token = crypto.randomUUID()
  db.sessions[token] = user.id
  const { id, name, email, role, businessId, staffId } = user
  return { token, user: { id, name, email, role, businessId, staffId } }
}

function uniqueSlug(db: Database, name: string) {
  const base =
    name
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'business'
  let slug = base
  for (let n = 2; db.businesses.some((business) => business.slug === slug); n++) {
    slug = `${base}-${n}`
  }
  return slug
}

export const authHandlers = [
  route<LoginInput, string>(
    'post',
    '/auth/login',
    ({ db }, { email }, passwordHash) => {
      const user = db.users.find((candidate) => candidate.email === email.toLowerCase())
      const matches = user?.passwordHash === passwordHash
      if (!user || !matches) {
        throw new ProblemError(
          'invalid-credentials',
          401,
          'Login failed',
          'That email and password don’t match. Check both and try again.',
        )
      }
      return startSession(db, user)
    },
    {
      body: loginInputSchema,
      prepare: async ({ email, password }) => {
        const salt = await transaction(
          (db) => db.users.find((user) => user.email === email.toLowerCase())?.salt,
        )
        return hashPassword(password, salt ?? 'unknown')
      },
    },
  ),

  route<SignupInput, { salt: string; passwordHash: string }>(
    'post',
    '/auth/signup',
    ({ db }, input, { salt, passwordHash }) => {
      const email = input.email.toLowerCase()
      if (db.users.some((user) => user.email === email)) {
        throw new ProblemError(
          'email-taken',
          409,
          'Email in use',
          'An account with this email already exists. Log in instead.',
        )
      }
      let businessId: string | null = null
      if (input.role === 'owner') {
        businessId = crypto.randomUUID()
        db.businesses.push({
          id: businessId,
          slug: uniqueSlug(db, input.businessName),
          name: input.businessName,
          tagline: '',
          address: '',
          phone: '',
          timeZone: input.timeZone,
          currency: currencyFor(input.timeZone),
          slotStepMin: 30,
          cancellationNoticeHours: 3,
        })
      }
      const user: StoredUser = {
        id: crypto.randomUUID(),
        name: input.name,
        email,
        role: input.role,
        businessId,
        staffId: null,
        salt,
        passwordHash,
      }
      db.users.push(user)
      return startSession(db, user)
    },
    {
      body: signupInputSchema,
      status: 201,
      prepare: async ({ password }) => {
        const salt = crypto.randomUUID()
        return { salt, passwordHash: await hashPassword(password, salt) }
      },
    },
  ),
]
