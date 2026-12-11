import type { z } from 'zod'
import { problemSchema, type ProblemCode } from './contract'
import { clearSession, getToken } from './session'

const baseUrl = `${(import.meta.env.VITE_API_BASE_URL as string | undefined) ?? ''}/api/v1`

export class ApiError extends Error {
  readonly code: ProblemCode
  readonly status: number

  constructor(code: ProblemCode, status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

export function isApiError(error: unknown, ...codes: ProblemCode[]): error is ApiError {
  return error instanceof ApiError && (codes.length === 0 || codes.includes(error.code))
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  return 'Check your connection and try again.'
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  query?: Record<string, string | number | null | undefined>
  manageToken?: string | undefined
  signal?: AbortSignal
}

async function send(path: string, options: RequestOptions): Promise<Response> {
  const { method = 'GET', body, query = {}, manageToken, signal } = options
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== null && value !== undefined) params.set(key, String(value))
  }
  const search = params.size > 0 ? `?${params}` : ''

  const headers = new Headers({ Accept: 'application/json' })
  const token = getToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (manageToken) headers.set('X-Manage-Token', manageToken)
  if (body !== undefined) headers.set('Content-Type', 'application/json')

  const response = await fetch(new URL(`${baseUrl}${path}${search}`, window.location.origin), {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    ...(signal ? { signal } : {}),
  })
  if (response.ok) return response

  const problem = problemSchema.safeParse(await response.json().catch(() => null))
  const code = problem.success ? problem.data.type : 'unknown'
  if (code === 'unauthenticated') clearSession()
  throw new ApiError(
    code,
    response.status,
    problem.success ? problem.data.detail : 'Something went wrong on our side. Try again shortly.',
  )
}

/** Sends a request and validates the response, so a contract drift fails here and not in the UI. */
export async function request<T extends z.ZodType>(
  path: string,
  schema: T,
  options: RequestOptions = {},
): Promise<z.infer<T>> {
  const response = await send(path, options)
  return schema.parse(await response.json())
}

export async function requestVoid(path: string, options: RequestOptions = {}): Promise<void> {
  await send(path, options)
}
