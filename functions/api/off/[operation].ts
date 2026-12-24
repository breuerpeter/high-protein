import { providerCode, validGTIN } from '../../../src/gtin'
import { lookupLanguages } from '../../../src/locale'

type Context = {
  request: Request
  params: { operation: string }
  env: { OFF_CONTACT?: string }
}

const labelFields = [
  'categories_tags',
  'product_quantity',
  'product_quantity_unit',
  'nutrition_data_per',
  'serving_size',
  'nutriments',
]

// Best effort per warm isolate. No codes, addresses or queries in these buckets.
const quotas = {
  product: { limit: 15, times: [] as number[], blockedUntil: 0 },
  search: { limit: 10, times: [] as number[], blockedUntil: 0 },
}
function reserve(bucket: typeof quotas.product): number {
  const now = Date.now()
  bucket.times = bucket.times.filter((t) => t > now - 60_000)
  if (bucket.blockedUntil > now) return Math.ceil((bucket.blockedUntil - now) / 1000)
  if (bucket.times.length >= bucket.limit) return Math.ceil((bucket.times[0] + 60_000 - now) / 1000)
  bucket.times.push(now)
  return 0
}

function json(status: number, data: object = {}, retry?: number) {
  const headers = new Headers({ 'Cache-Control': 'no-store' })
  if (retry) headers.set('Retry-After', String(retry))
  return Response.json(data, { status, headers })
}

function pick(row: unknown, fields: string[]) {
  if (row === null || typeof row !== 'object') return {}
  return Object.fromEntries(Object.entries(row).filter(([field]) => fields.includes(field)))
}

async function parseInput(request: Request) {
  const reader = request.body?.getReader()
  if (!reader) throw new Error()
  const decoder = new TextDecoder()
  let text = ''
  let size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > 1024) {
      await reader.cancel()
      throw new Error()
    }
    text += decoder.decode(value, { stream: true })
  }
  const input: unknown = JSON.parse(text + decoder.decode())
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error()
  return input as Record<string, unknown>
}

export async function onRequest({ request, params: { operation }, env }: Context) {
  if (operation !== 'product' && operation !== 'search') return json(404)
  if (request.method !== 'POST') return json(405)
  const origin = request.headers.get('Origin')
  if (origin && origin !== new URL(request.url).origin) return json(403)
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return json(415)
  const input = await parseInput(request).catch(() => null)
  if (!input) return json(400)
  const { code, query, page } = input
  const langs = lookupLanguages(
    (request.headers.get('Accept-Language') ?? '')
      .split(',')
      .map((tag) => tag.trim().split(/[-;]/)[0].toLowerCase()),
  )
  const identity = [
    'code',
    'product_name',
    ...langs.map((lang) => 'product_name_' + lang),
    'brands',
    'quantity',
  ]
  const fields = identity.concat(operation === 'product' ? labelFields : ['countries', 'lang'])
  let url: string
  let body: string | undefined
  if (operation === 'product') {
    if (Object.keys(input).length !== 1 || typeof code !== 'string' || !validGTIN(code)) return json(400)
    url =
      'https://world.openfoodfacts.org/api/v2/product/' +
      providerCode(code) +
      '.json?fields=' +
      fields.join(',')
  } else {
    if (
      Object.keys(input).length !== 2 ||
      typeof query !== 'string' ||
      query.trim().length < 2 ||
      query.length > 80 ||
      /[\p{Cc}]/u.test(query) ||
      typeof page !== 'number' ||
      !Number.isInteger(page) ||
      page < 1 ||
      page > 100
    )
      return json(400)
    // Search-a-licious accepts Lucene syntax. Only send words from the name.
    const words = query.replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()
    if (!words) return json(400)
    url = 'https://search.openfoodfacts.org/search'
    body = JSON.stringify({ q: words, page, page_size: 10, langs, fields })
  }

  const contact = env.OFF_CONTACT?.trim()
  if (!contact || contact.length > 254) return json(503)
  const email = /^[\w.+%-]+@[\w.-]+\.[a-z]{2,}$/i.test(contact)
  const project = /^https:\/\/[\w.-]+\.[a-z]{2,}(?:\/[\w.~-]*)*$/i.test(contact)
  if (!email && !project) return json(503)
  const quota = quotas[operation]
  const wait = reserve(quota)
  if (wait) return json(429, {}, wait)

  const controller = new AbortController()
  const cancel = () => controller.abort()
  const timer = setTimeout(cancel, 6500)
  request.signal.addEventListener('abort', cancel, { once: true })
  try {
    if (request.signal.aborted) return json(408)
    const result = await fetch(url, {
      method: body ? 'POST' : 'GET',
      body,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'User-Agent': 'proteinz/1.0.0 (' + contact + ')',
      },
      signal: controller.signal,
      redirect: 'manual',
    })
    if (!result.ok) {
      const after = result.headers.get('Retry-After')
      if (after || result.status === 429 || result.status === 503) {
        const seconds =
          after && /^\d+$/.test(after)
            ? Number(after)
            : Math.ceil((Date.parse(after ?? '') - Date.now()) / 1000)
        const delay = seconds > 0 && Number.isFinite(seconds) ? seconds : 60
        quota.blockedUntil = Math.max(quota.blockedUntil, Date.now() + delay * 1000)
        return json(result.status === 429 ? 429 : 503, {}, delay)
      }
      return json(result.status === 404 ? 404 : 502)
    }
    const data = (await result.json()) as { hits?: unknown[]; product?: unknown; status?: number }
    if (operation === 'search') {
      if (!Array.isArray(data.hits)) return json(502)
      return json(200, { products: data.hits.slice(0, 10).map((hit) => pick(hit, fields)) })
    }
    if (!data.product || data.status === 0) return json(404)
    return json(200, { product: pick(data.product, fields) })
  } catch {
    return json(controller.signal.aborted ? 504 : 502)
  } finally {
    clearTimeout(timer)
    request.signal.removeEventListener('abort', cancel)
  }
}
