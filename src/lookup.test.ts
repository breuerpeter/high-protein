import { afterEach, describe, expect, it, vi } from 'vitest'
import { canonical, providerCode, validGTIN } from './gtin'
import { lookupOff, searchOff } from './lookup'
import { onRequest } from '../functions/api/off/[operation]'

describe('barcode formats', () => {
  it.each(['96385074', '034000470693', '3017620422003', '10012345000017'])('checks %s', (code) => {
    expect(validGTIN(code)).toBe(true)
    expect(validGTIN(code.slice(0, -1) + '8')).toBe(false)
  })
  it.each(['', '00000000', '03400047o693', '123456789', ' 96385074', '96385074 '])('rejects %s', (code) => {
    expect(validGTIN(code)).toBe(false)
    expect(canonical(code)).toBe('')
  })
  it('uses 14 digits locally and the provider’s normalized format upstream', () => {
    expect(canonical('034000470693')).toBe('00034000470693')
    expect(canonical('0034000470693')).toBe('00034000470693')
    expect(providerCode('034000470693')).toBe('0034000470693')
    expect(providerCode('00000096385074')).toBe('96385074')
    expect(providerCode('10012345000017')).toBe('10012345000017')
  })
})

const code = '034000470693'
const row = {
  code: '0034000470693',
  product_name_de: 'Test Skyr',
  product_name: 'Skyr original',
  quantity: '0,45 kg',
  product_quantity: 450,
  product_quantity_unit: 'g',
}
const facts = {
  proteins_100g: 11,
  'energy-kcal_100g': 63,
  fiber_100g: 0,
  salt_100g: 0.14,
  fat_100g: 1,
  'saturated-fat_100g': 0.5,
  carbohydrates_100g: 3.3,
  sugars_100g: 2.4,
}
const signal = new AbortController().signal
function mock(body: unknown, init?: ResponseInit) {
  const request = vi.fn(async () => Response.json(body, init))
  vi.stubGlobal('fetch', request)
  return request
}
function importLabel(extra: Record<string, unknown>) {
  mock({ product: { ...row, nutriments: facts, ...extra } })
  return lookupOff(code, signal)
}
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('lookups', () => {
  it('sends only the site origin as referrer to the local lookup proxy', async () => {
    const request = mock({ products: [], product: { ...row, nutriments: facts } })
    await searchOff('Skyr', 1, signal)
    await lookupOff(code, signal)
    const policy = expect.objectContaining({
      mode: 'same-origin',
      referrerPolicy: 'strict-origin',
      credentials: 'omit',
      redirect: 'error',
    })
    expect(request).toHaveBeenCalledWith('/api/off/search', policy)
    expect(request).toHaveBeenCalledWith('/api/off/product', policy)
  })
  it('deduplicates hits and keeps unknown brands, without fetching details', async () => {
    const request = mock({ products: [row, { ...row, code }, { ...row, code: '123' }] })
    expect(await searchOff('Skyr', 2, signal)).toEqual([
      { code: row.code, name: 'Test Skyr', brand: '', quantity: '0,45 kg' },
    ])
    expect(request).toHaveBeenCalledTimes(1)
    expect(request).toHaveBeenCalledWith(
      '/api/off/search',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ query: 'Skyr', page: 2 }),
      }),
    )
  })
  it('prioritizes German labels and removes search-index locale prefixes from brand tags', async () => {
    mock({
      products: [
        { code: '3017620422003', product_name: 'Original' },
        { ...row, brands: ['xx:Arla', 'de:Test'] },
      ],
    })
    expect((await searchOff('Skyr', 1, signal))[0]).toEqual({
      code: row.code,
      name: 'Test Skyr',
      brand: 'Arla, Test',
      quantity: '0,45 kg',
    })
  })
  it('retains the original code, nutrients, and source, without external prices or quality overrides', async () => {
    const { product } = await importLabel({ price: 500, priceCents: 500, diaas: 120 })
    expect(product).toMatchObject({
      barcode: code,
      name: 'Test Skyr',
      grams: 450,
      category: 0,
      protein: 11,
      kcal: 63,
      fiber: 0,
      salt: 0.14,
      fat: 1,
      saturatedFat: 0.5,
      carbohydrate: 3.3,
      sugars: 2.4,
      url: 'https://world.openfoodfacts.org/product/0034000470693',
    })
    expect(product.origins?.protein).toBe('Open Food Facts')
    expect(product.priceCents).toBeUndefined()
    expect(product.diaas).toBeUndefined()
    expect(Date.parse(product.importedAt!)).toBeGreaterThan(0)
  })
  it('converts only verified kJ, retains salt bounds and leaves missing data blank', async () => {
    const { product, warning } = await importLabel({
      nutriments: { 'energy-kj_100g': 418.4, salt_100g: 0.01, salt_modifier: '<' },
    })
    expect(product.kcal).toBeCloseTo(100)
    expect(warning).toContain('kJ')
    expect(product.origins?.kcal).toContain('kJ')
    expect(product.salt).toBe('<0.01')
    expect(product.fiber).toBeUndefined()
    expect(product.protein).toBeUndefined()
    const { product: bad } = await importLabel({ nutriments: { energy_100g: 200, proteins_100g: '1e2' } })
    expect(bad.kcal).toBeUndefined()
    expect(bad.protein).toBeUndefined()
  })
  it.each([{ quantity: '250 ml' }, { product_quantity_unit: 'l' }, { nutrition_data_per: '100 ml' }])(
    'drops per-volume data %o',
    async (extra) => {
      const { product, warning } = await importLabel(extra)
      expect(warning).toMatch(/volume|ml/i)
      expect(product.grams).toBeUndefined()
      expect(product.kcal).toBeUndefined()
      expect(product.protein).toBeUndefined()
      expect(product.salt).toBeUndefined()
    },
  )
  it.each([
    { quantity: '3 × 150g' },
    { product_quantity: 150 },
    { categories_tags: ['en:canned-tunas'] },
    { quantity: '450g gross' },
  ])('requires usable mass for %o', async (extra) => {
    const { product, warning } = await importLabel(extra)
    expect(product.grams).toBeUndefined()
    expect(warning).toMatch(/weight|grams/i)
  })
  it('rejects mismatches, cancelled requests, missing matches and static HTML', async () => {
    await expect(importLabel({ code: '3017620422003' })).rejects.toThrow()
    mock({ product: row })
    const cancel = new AbortController()
    const pending = lookupOff(code, cancel.signal)
    cancel.abort()
    await expect(pending).rejects.toThrow()
    mock({ status: 0 })
    await expect(lookupOff(code, signal)).rejects.toThrow()
    vi.stubGlobal('fetch', async () => new Response('<html>'))
    await expect(lookupOff(code, signal)).rejects.toThrow(/manual/i)
  })
  it('times out a stranded lookup', async () => {
    vi.useFakeTimers()
    vi.stubGlobal(
      'fetch',
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal!.addEventListener('abort', () => reject(new Error('aborted')))
        }),
    )
    const timedOut = expect(lookupOff(code, signal)).rejects.toThrow(/time/i)
    await vi.advanceTimersByTimeAsync(12000)
    await timedOut
  })
  it('honors provider cooldown without an automatic retry', async () => {
    vi.useFakeTimers()
    const request = mock({}, { status: 429, headers: { 'Retry-After': '60' } })
    await expect(searchOff('Skyr', 1, signal)).rejects.toThrow(/60/)
    await expect(searchOff('Quark', 1, signal)).rejects.toThrow(/60/)
    expect(request).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(60000)
    expect(request).toHaveBeenCalledTimes(1)
  })
})

function proxy(
  operation: string,
  body: object,
  contact = 'unit@example.org',
  origin = 'https://app.example.org',
) {
  const request = new Request('https://app.example.org/api/off/' + operation, {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', origin },
  })
  return onRequest({ request, params: { operation }, env: { OFF_CONTACT: contact } })
}

describe('Pages Functions', () => {
  it('rejects cross-origin calls, extra fields, invalid inputs and missing configuration before fetch', async () => {
    const request = mock({})
    expect((await proxy('product', { code }, '', 'https://other.example.org')).status).toBe(403)
    expect((await proxy('product', { code }, '')).status).toBe(503)
    expect((await proxy('product', { code, url: 'https://other.example.org' })).status).toBe(400)
    expect((await proxy('product', { code: '123456789' })).status).toBe(400)
    expect((await proxy('search', { query: 'X', page: 1 })).status).toBe(400)
    expect((await proxy('search', { query: 'Skyr', page: 1.2 })).status).toBe(400)
    expect((await proxy('search', { query: 'a'.repeat(81), page: 1 })).status).toBe(400)
    expect(request).not.toHaveBeenCalled()
  })
  it('restricts v2 detail reads to fixed fields and no redirects', async () => {
    const request = mock({ product: { ...row, price: 200, nutriments: facts } })
    const response = await proxy('product', { code })
    expect(response.headers.get('Cache-Control')).toContain('no-store')
    expect(await response.json()).toEqual({ product: { ...row, nutriments: facts } })
    expect(request).toHaveBeenCalledWith(
      expect.stringMatching(
        /^https:\/\/world\.openfoodfacts\.org\/api\/v2\/product\/0034000470693\.json\?fields=/,
      ),
      expect.objectContaining({
        method: 'GET',
        redirect: 'manual',
        headers: expect.objectContaining({ 'User-Agent': 'proteinz/1.0.0 (unit@example.org)' }),
      }),
    )
  })
  it('allows HTTPS project contact URLs and rejects embedded credentials', async () => {
    const request = mock({ product: row })
    const contact = 'https://github.com/example/project'
    expect((await proxy('product', { code }, 'https://secret@github.com/example/project')).status).toBe(503)
    expect((await proxy('product', { code }, 'https://github.com/example/project?key=value')).status).toBe(
      503,
    )
    expect((await proxy('product', { code }, contact)).status).toBe(200)
    expect(request).toHaveBeenCalledTimes(1)
    expect(request).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        headers: expect.objectContaining({ 'User-Agent': 'proteinz/1.0.0 (' + contact + ')' }),
      }),
    )
  })
  it('uses Search-a-licious and exposes only identity fields', async () => {
    const request = mock({
      hits: [
        {
          code: row.code,
          product_name: { de: 'Skyr' },
          brands: ['Test'],
          quantity: '450g',
          nutriments: facts,
        },
      ],
    })
    const response = await proxy('search', { query: 'Skyr', page: 2 })
    expect(request).toHaveBeenCalledWith(
      'https://search.openfoodfacts.org/search',
      expect.objectContaining({
        method: 'POST',
        body: expect.stringContaining('"langs":["de","en"]'),
      }),
    )
    expect(await response.json()).toEqual({
      products: [{ code: row.code, product_name: { de: 'Skyr' }, brands: ['Test'], quantity: '450g' }],
    })
  })
  it('propagates Retry-After and pauses new requests in this worker', async () => {
    const request = mock({}, { status: 429, headers: { 'Retry-After': '120' } })
    const result = await proxy('product', { code })
    expect(result.status).toBe(429)
    expect(result.headers.get('Retry-After')).toBe('120')
    expect((await proxy('product', { code })).status).toBe(429)
    expect(request).toHaveBeenCalledTimes(1)
  })
})
