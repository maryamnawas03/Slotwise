import { delay, http, HttpResponse, type HttpHandler } from 'msw'
import type { z } from 'zod'
import type { Business, Problem, ProblemCode, Role } from '@/api/contract'
import { publishChange } from '@/api/live'
import { transaction, type Database, type StoredUser } from './db'

/** Thrown inside a handler to answer with an RFC 9457 problem body. */
export class ProblemError extends Error {
  readonly problem: Problem

  constructor(type: ProblemCode, status: number, title: string, detail: string) {
    super(detail)
    this.problem = { type, status, title, detail }
  }
}

export const notFound = (what: string) =>
  new ProblemError('not-found', 404, 'Not found', `We couldn’t find that ${what}.`)

export interface Context {
  db: Database
  now: number
  user: StoredUser | null
  param: (name: string) => string
  query: (name: string) => string | null
  manageToken: string | null
  /** Tell every open tab that free slots for this business may have changed. */
  changed: (slug: string) => void
}

type Method = 'get' | 'post' | 'put' | 'delete'

/** Simulated network time. Long enough to show real loading states, off in unit tests. */
const LATENCY_MS = import.meta.env.MODE === 'test' ? 0 : 220

interface RouteOptions<TBody, TPrepared> {
  body?: z.ZodType<TBody>
  /** Async work that must finish before the database is locked. */
  prepare?: (body: TBody) => Promise<TPrepared>
  status?: number
}

export function route<TBody = undefined, TPrepared = undefined>(
  method: Method,
  path: string,
  resolve: (context: Context, body: TBody, prepared: TPrepared) => unknown,
  options: RouteOptions<TBody, TPrepared> = {},
): HttpHandler {
  return http[method](`*/api/v1${path}`, async ({ request, params }) => {
    if (LATENCY_MS > 0) await delay(LATENCY_MS)
    try {
      let body = undefined as TBody
      if (options.body) {
        const parsed = options.body.safeParse(await request.json().catch(() => null))
        if (!parsed.success) {
          const detail = parsed.error.issues[0]?.message ?? 'Check the form and try again.'
          throw new ProblemError('validation', 400, 'Invalid request', detail)
        }
        body = parsed.data
      }
      const prepared = (await options.prepare?.(body)) as TPrepared
      const url = new URL(request.url)
      const token = request.headers.get('Authorization')?.replace('Bearer ', '')
      const changedSlugs = new Set<string>()

      const result = await transaction((db) => {
        const userId = token ? db.sessions[token] : undefined
        return resolve(
          {
            db,
            now: Date.now(),
            user: db.users.find(({ id }) => id === userId) ?? null,
            param: (name) => String(params[name]),
            query: (name) => url.searchParams.get(name),
            manageToken: request.headers.get('X-Manage-Token'),
            changed: (slug) => changedSlugs.add(slug),
          },
          body,
          prepared,
        )
      })

      changedSlugs.forEach(publishChange)
      if (result === undefined) return new HttpResponse(null, { status: 204 })
      return HttpResponse.json(result as object, { status: options.status ?? 200 })
    } catch (error) {
      if (!(error instanceof ProblemError)) throw error
      return HttpResponse.json(error.problem, {
        status: error.problem.status,
        headers: { 'Content-Type': 'application/problem+json' },
      })
    }
  })
}

export function requireUser({ user }: Context): StoredUser {
  if (!user) {
    throw new ProblemError('unauthenticated', 401, 'Signed out', 'Log in again to continue.')
  }
  return user
}

/** Returns the caller's own business, so one tenant can never read another's rows. */
export function requireMember(
  context: Context,
  ...roles: Role[]
): { user: StoredUser; business: Business } {
  const user = requireUser(context)
  const business = context.db.businesses.find(({ id }) => id === user.businessId)
  if (!business || !roles.includes(user.role)) {
    throw new ProblemError('forbidden', 403, 'Not allowed', 'Your account can’t do this.')
  }
  return { user, business }
}
