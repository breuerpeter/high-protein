import { canonical, providerCode, validGTIN } from './gtin'
import type { Product } from './model'

export const kjOrigin = 'Open Food Facts · converted from kJ'
export type Hit = { code: string; name: string; brand: string; quantity: string }
type Row = Record<string, unknown>
const unavailable = 'Online lookup unavailable. Enter the label manually.'
const cooldown = { product: 0, search: 0 }

function object(value: unknown): Row {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Row) : {}
}

async function post(operation: keyof typeof cooldown, body: object, signal: AbortSignal) {
  function waiting() {
    const seconds = Math.ceil((cooldown[operation] - Date.now()) / 1000)
    if (seconds > 0) throw new Error(`Try again in ${seconds} seconds or enter the label manually.`)
  }
  signal.throwIfAborted()
  waiting()
  const controller = new AbortController()
  const cancel = () => controller.abort()
  const timer = setTimeout(cancel, 8500)
  signal.addEventListener('abort', cancel, { once: true })
  try {
    const response = await fetch('/api/off/' + operation, {
      method: 'POST',
      mode: 'same-origin',
      // WebKit sends Origin: null under the page's no-referrer policy, which the proxy rejects.
      referrerPolicy: 'strict-origin',
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    }).catch(() => null)
    signal.throwIfAborted()
    const after = response?.headers.get('Retry-After')
    if (after || response?.status === 429) {
      const ms = after && /^\d+$/.test(after) ? Number(after) * 1000 : Date.parse(after ?? '') - Date.now()
      cooldown[operation] = Date.now() + (ms > 0 ? ms : 60_000)
      waiting()
    }
    const data: unknown = response?.ok ? await response.json().catch(() => null) : null
    signal.throwIfAborted()
    if (controller.signal.aborted || response?.status === 504)
      throw new Error('Lookup timed out. Enter the label manually.')
    if (response?.status === 404) throw new Error('No match. Enter the label manually.')
    if (!data) throw new Error(unavailable)
    return object(data)
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', cancel)
  }
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim().slice(0, 500) : ''
}

function identify(row: Row): Hit {
  // The search index can return a language map, while v2 supplies flat strings.
  const names = object(row.product_name)
  const name =
    text(row.product_name_de) ||
    text(names.de) ||
    text(row.product_name) ||
    text(names.main) ||
    text(names.en) ||
    Object.values(names).map(text).find(Boolean) ||
    ''
  const brand = Array.isArray(row.brands)
    ? row.brands
        .map((v) => text(v).replace(/^[a-z]{2}:/i, ''))
        .filter(Boolean)
        .join(', ')
        .slice(0, 500)
    : text(row.brands)
  return { code: text(row.code), name, brand, quantity: text(row.quantity) }
}

export async function searchOff(query: string, page: number, signal: AbortSignal): Promise<Hit[]> {
  query = query.trim()
  if (query.length < 2 || query.length > 80) throw new Error('Search with 2 to 80 characters.')
  const { products } = await post('search', { query, page }, signal)
  if (!Array.isArray(products)) throw new Error(unavailable)
  const seen = new Set<string>()
  const hits: Hit[] = []
  const german = (row: Row) => Number(Boolean(text(row.product_name_de) || text(object(row.product_name).de)))
  for (const item of products.map(object).sort((a, b) => german(b) - german(a))) {
    const hit = identify(item)
    const key = canonical(hit.code)
    if (!key || seen.has(key)) continue
    seen.add(key)
    hits.push(hit)
    if (hits.length === 10) break
  }
  return hits
}

function categoryHint(name: string, tags: unknown) {
  const hint = name + ' ' + (Array.isArray(tags) ? tags.map(text).join(' ') : '')
  const patterns = [
    /\bskyrs?\b/i,
    /magerquark|quark.*mager|low[- ]fat[- ]quark/i,
    /harzer/i,
    /sojabohnen|soybean/i,
    /whey.*(?:concentrate|konzentrat)/i,
    /soja[- ]?(?:schnetzel|granulat)|textured[- ]soy/i,
    /(?:clear[- ]whey|whey.*isolat)/i,
    /hähnchenbrust|chicken[- ]breast/i,
    /rote[- ]linsen|red[- ]lentil/i,
    /thunfisch|\btunas?\b/i,
    /haferflocken|rolled[- ]oats/i,
    /pasta|spaghetti|fusilli/i,
    /erdnüsse|\bpeanuts?\b/i,
  ]
  const matches = patterns.flatMap((pattern, id) => (pattern.test(hint) ? [id] : []))
  const drained = matches.includes(9) || /drain|abtropf|\bcanned\b|konserv/i.test(hint)
  return { category: matches.length === 1 ? matches[0] : -1, drained }
}

function amount(raw: unknown, max: number, allowZero = false) {
  const n =
    typeof raw === 'number'
      ? raw
      : /^\d+(?:[.,]\d+)?$/.test(text(raw))
        ? Number(text(raw).replace(',', '.'))
        : NaN
  return n <= max && (n > 0 || (allowZero && n === 0)) ? n : undefined
}

function usableWeight(row: Row) {
  function grams(value: unknown, unit: string) {
    const n = amount(value, Number.MAX_SAFE_INTEGER)
    if (!n) return
    if (/^g$/i.test(unit)) return n
    if (/^kg$/i.test(unit)) return n * 1000
  }
  // An ambiguous package description wins over a derived product_quantity.
  const quantity = text(row.quantity)
  const label = /^(\d+(?:[.,]\d+)?)\s*(kg|g)$/i.exec(quantity)
  const structured = grams(row.product_quantity, text(row.product_quantity_unit))
  if (!quantity) return structured
  if (!label) return
  const printed = grams(label[1], label[2])
  if (structured && printed && Math.abs(printed - structured) > 1e-8) return
  return printed
}

const optional = {
  salt: 'salt',
  fiber: 'fiber',
  fat: 'fat',
  saturatedFat: 'saturated-fat',
  carbohydrate: 'carbohydrates',
  sugars: 'sugars',
} as const

export async function lookupOff(code: string, signal: AbortSignal) {
  if (!validGTIN(code)) throw new Error('Check the barcode digits.')
  const data = await post('product', { code }, signal)
  const row = object(data.product)
  const { code: result, name, brand } = identify(row)
  if (canonical(result) !== canonical(code)) throw new Error('No matching barcode. Enter the label manually.')
  const { category, drained } = categoryHint(name, row.categories_tags)
  const product: Partial<Product> = {
    barcode: code,
    name,
    brand,
    importedAt: new Date().toISOString(),
    url: 'https://world.openfoodfacts.org/product/' + providerCode(code),
  }
  if (category !== -1) product.category = category
  const notes: string[] = []
  const facts = object(row.nutriments)
  const volume = [row.product_quantity_unit, row.quantity, row.nutrition_data_per, row.serving_size].some(
    (value) => /(?:^|\d|\s)(?:[mcd]?l|lit(?:er|re)s?|fl\.?\s*oz)\b/i.test(text(value)),
  )
  let converted = false
  if (volume) {
    notes.push('Volume label. Use grams and nutrition per 100 g only.')
  } else {
    const grams = drained ? undefined : usableWeight(row)
    if (grams) product.grams = grams
    else notes.push(drained ? 'Enter the drained weight in grams.' : 'Confirm the usable weight in grams.')
    const protein = amount(facts.proteins_100g, 100)
    if (protein && !facts.proteins_modifier) product.protein = protein
    const kcal = amount(facts['energy-kcal_100g'], 1000)
    const kj =
      amount(facts['energy-kj_100g'], 4184) ??
      (text(facts.energy_unit).toLowerCase() === 'kj' ? amount(facts.energy_100g, 4184) : undefined)
    if (kcal) product.kcal = kcal
    else if (kj && facts['energy-kcal_100g'] == null) {
      product.kcal = kj / 4.184
      converted = true
      notes.push('Converted kJ to kcal.')
    }
    for (const key of Object.keys(optional) as (keyof typeof optional)[]) {
      const field = optional[key]
      const raw = facts[field + '_100g']
      const bound = text(raw).startsWith('<')
      const modifier = bound ? '<' : text(facts[field + '_modifier'])
      const n = amount(bound ? text(raw).slice(1) : raw, 100, true)
      if (n === undefined) continue
      if (!modifier) product[key] = n
      else if (modifier === '<' && n > 0) product[key] = '<' + n
    }
  }
  const origins = Object.fromEntries(Object.keys(product).map((key) => [key, 'Open Food Facts']))
  if (converted) origins.kcal = kjOrigin
  if (category !== -1) origins.category = 'Suggested from Open Food Facts'
  product.origins = origins
  return { product, warning: notes.join(' ') }
}
