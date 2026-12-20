const TOKEN_KEY = 'ledger.token'

export const session = {
  get: () => sessionStorage.getItem(TOKEN_KEY),
  set: (token: string) => sessionStorage.setItem(TOKEN_KEY, token),
  clear: () => sessionStorage.removeItem(TOKEN_KEY),
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
  }
}

export interface Me {
  id: number
  email: string
  role: 'user' | 'admin'
  balanceCents: number
  frozen: boolean
  twoFactorEnabled: boolean
}

export interface Transaction {
  id: number
  fromEmail: string
  toEmail: string
  amountCents: number
  note: string
  createdAt: string
}

export interface Health {
  status: string
  bugsEnabled: string[]
}

export interface AdminUser {
  id: number
  email: string
  role: string
  balanceCents: number
  frozen: boolean
}

export interface AuditRow {
  id: number
  actorEmail: string
  action: string
  entity: string
  entityId: number
  oldValue: unknown
  newValue: unknown
  createdAt: string
}

export async function api<T>(path: string, options: { method?: string; body?: unknown; headers?: Record<string, string> } = {}): Promise<T> {
  const token = session.get()
  const res = await fetch(`/api${path}`, {
    method: options.method ?? (options.body === undefined ? 'GET' : 'POST'),
    headers: {
      ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })
  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    if (res.status === 401 && token) session.clear()
    throw new ApiError(res.status, data.error?.code ?? 'UNKNOWN', data.error?.message ?? 'Request failed.')
  }
  return data as T
}

export const formatMoney = (cents: number) =>
  (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** "12.34" → 1234; anything that isn't a plain amount with up to 2 decimals → null. */
export function toCents(text: string): number | null {
  const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(text.trim())
  if (!match) return null
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
}
