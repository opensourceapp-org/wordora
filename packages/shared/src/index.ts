export function createId(prefix: string): string {
  const cryptoObj = globalThis.crypto
  if (cryptoObj?.randomUUID) {
    return `${prefix}_${cryptoObj.randomUUID()}`
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
}

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

export function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function countWords(text: string): number {
  const matches = text.trim().match(/[^\s]+/g)
  return matches ? matches.length : 0
}

const SECRET_KEYS = new Set(['apikey', 'api_key', 'token', 'secret', 'password', 'access_token'])

export function containsSecretField(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false
  for (const [key, nested] of Object.entries(value)) {
    if (SECRET_KEYS.has(key.toLowerCase())) return true
    if (containsSecretField(nested)) return true
  }
  return false
}

export function stripSecretQuery(endpoint: string): { endpoint: string; removed: string[] } {
  try {
    const url = new URL(endpoint)
    const removed: string[] = []
    for (const key of [...url.searchParams.keys()]) {
      if (SECRET_KEYS.has(key.toLowerCase())) {
        removed.push(key)
        url.searchParams.delete(key)
      }
    }
    return { endpoint: url.toString(), removed }
  } catch {
    return { endpoint, removed: [] }
  }
}

export class WordoraError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'WordoraError'
    this.code = code
  }
}
