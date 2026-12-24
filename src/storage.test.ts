import 'fake-indexeddb/auto'
import { clear, createStore, get, set } from 'idb-keyval'
import { describe, expect, it, beforeEach, vi } from 'vitest'
import { starters } from './test-products'
import { fresh, unknown, type Data } from './model'
import { commit, ConflictError, exportFile, load, parseBackup, validate } from './storage'

const savedAt = '2026-02-28T19:24:37.015Z'
const id = '92eccdd5-41cd-4a05-a37c-06b9e8d61b24'
const store = createStore('protein-compare', 'data')

function sample(): Data {
  return {
    ...fresh(),
    products: [{ ...starters[0], id, priceConfirmedAt: savedAt }],
    preferred: { 0: id },
  }
}

function file(fields: object) {
  return new File(
    [
      JSON.stringify({
        format: 'protein-compare-collection',
        schemaVersion: 2,
        exportedAt: savedAt,
        ...sample(),
        ...fields,
      }),
    ],
    'backup.json',
  )
}

describe('IndexedDB collection', () => {
  beforeEach(() => clear(store))

  it('drops only the obsolete V2 group on read and persists that on the next save', async () => {
    const data = sample()
    const category = { id: 21, name: 'Tofu', basis: 'as sold', ...unknown, diaas: 85, diaasConfidence: 74 }
    data.categories.push(category)
    data.products[0].category = category.id
    data.preferred = { 21: id }
    const previous = structuredClone(data)
    Object.assign(previous.categories.at(-1)!, { group: 'Legumes and soy' })
    const row = { schemaVersion: 2, revision: 3, data: previous }
    await set('collection', row, store)
    const loaded = await load()
    expect(loaded).toEqual({ revision: 3, data })
    expect(await parseBackup(file(previous))).toEqual(data)
    expect(await get('collection', store)).toEqual(row)
    await expect(commit(previous, 3)).rejects.toThrow()
    await commit(loaded.data, loaded.revision)
    expect(await get('collection', store)).toEqual({ schemaVersion: 2, revision: 4, data })
  })

  it('can open, save and export a full 5 MiB legacy collection after adding currency fields', async () => {
    const data = JSON.parse(JSON.stringify(sample()))
    delete data.settings.currency
    delete data.products[0].priceCurrency
    const item = { ...data.products[0], starterId: null }
    data.products = Array.from({ length: 1000 }, (_, i) => ({
      ...item,
      id: i === 0 ? id : crypto.randomUUID(),
    }))
    const limit = 5 * 1024 * 1024
    const padding = limit - file({ ...data, schemaVersion: 1 }).size
    for (const [i, p] of data.products.entries())
      p.notes = 'x'.repeat(Math.floor(padding / 1000) + Number(i < padding % 1000))
    const legacy = file({ ...data, schemaVersion: 1 })
    expect(legacy.size).toBe(limit)
    await set('collection', { schemaVersion: 1, revision: 1, data }, store)
    const loaded = await load()
    const imported = await parseBackup(legacy)
    expect(loaded.data.products).toHaveLength(1000)
    expect(await commit(imported, 1)).toBe(2)
    expect((await parseBackup(file(loaded.data))).products[999]).toEqual(imported.products[999])
  })

  it('reads legacy euro prices without touching a record until the next successful save', async () => {
    const data = JSON.parse(JSON.stringify(sample()))
    delete data.settings.currency
    delete data.products[0].priceCurrency
    const row = { schemaVersion: 1, revision: 8, data }
    await set('collection', row, store)
    const loaded = await load()
    expect(loaded.data.settings).toMatchObject({ currency: 'EUR' })
    expect(loaded.data.products[0]).toMatchObject({
      priceCurrency: 'EUR',
      priceCents: 129,
      priceConfirmedAt: savedAt,
    })
    expect(await get('collection', store)).toEqual(row)
    expect(await parseBackup(file({ ...data, schemaVersion: 1 }))).toEqual(loaded.data)
    expect(await commit(loaded.data, loaded.revision)).toBe(9)
    expect(await get('collection', store)).toMatchObject({ schemaVersion: 2, revision: 9, data: loaded.data })
  })

  it('starts empty and round trips an independent snapshot without repricing it', async () => {
    const initial = await load()
    expect(initial.revision).toBe(0)
    expect(initial.data.categories).toHaveLength(14)
    expect(initial.data.products).toEqual([])
    const data = sample()
    expect(await commit(data, initial.revision)).toBe(1)
    data.products[0].priceCents = 99
    expect(await load()).toEqual({ revision: 1, data: sample() })
  })

  it('rejects stale updates even if two tabs start their first save simultaneously', async () => {
    const results = await Promise.allSettled([commit(sample(), 0), commit(fresh(), 0)])
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
    expect(results.find((result) => result.status === 'rejected')?.reason).toBeInstanceOf(ConflictError)
    expect((await load()).revision).toBe(1)
  })

  it('keeps the previous revision and rows after invalid restore or commit', async () => {
    await commit(sample(), 0)
    await expect(parseBackup(file({ products: [] }))).rejects.toThrow()
    await expect(commit({ ...fresh(), preferred: { 0: id } }, 1)).rejects.toThrow()
    expect(await load()).toEqual({ revision: 1, data: sample() })
    expect(await commit(fresh(), 1)).toBe(2)
    expect((await load()).data.products).toEqual([])
  })

  it.each([
    { schemaVersion: 1, revision: 2, data: { ...sample(), products: [] } },
    { schemaVersion: 3, revision: 2, data: sample() },
    { schemaVersion: 1, revision: 2, data: sample(), pending: true },
  ])('never silently resets a malformed or incompatible store #%#', async (invalid) => {
    await set('collection', invalid, store)
    await expect(load()).rejects.toThrow()
    await expect(commit(sample(), 2)).rejects.toThrow()
    expect(await get('collection', store)).toEqual(invalid)
  })
})

describe('backup validation', () => {
  it('only strips valid legacy groups from custom V2 categories', async () => {
    const categories = fresh().categories
    const tofu = { id: 21, name: 'Tofu', basis: 'as sold', ...unknown }
    for (const custom of [tofu, { ...tofu, group: 'Legumes and soy' }]) {
      const restored = await parseBackup(file({ categories: [...categories, custom] }))
      expect(restored.categories.at(-1)).toEqual(tofu)
    }
    const extra = { ...tofu, group: 'Legumes and soy', draft: true }
    await expect(parseBackup(file({ categories: [...categories, extra] }))).rejects.toThrow()
    for (const group of ['Invalid', '', null, {}, 'toString']) {
      await expect(parseBackup(file({ categories: [...categories, { ...tofu, group }] }))).rejects.toThrow()
    }
    const changed = [{ ...categories[0], group: 'Nuts' }, ...categories.slice(1)]
    await expect(parseBackup(file({ categories: changed }))).rejects.toThrow()

    const legacy = JSON.parse(JSON.stringify(sample()))
    delete legacy.settings.currency
    delete legacy.products[0].priceCurrency
    legacy.schemaVersion = 1
    legacy.categories.push(tofu)
    expect((await parseBackup(file(legacy))).categories.at(-1)).toEqual(tofu)
    legacy.categories.at(-1).group = 'Dairy'
    await expect(parseBackup(file(legacy))).rejects.toThrow()
  })

  it('preserves unknown values, measured zeros, upper bounds and UTC confirmation times', async () => {
    const data = sample()
    data.products.push(
      { ...starters[16], id: crypto.randomUUID(), priceConfirmedAt: null },
      { ...starters[20], id: crypto.randomUUID(), priceConfirmedAt: null },
    )
    const restored = await parseBackup(file(data))
    expect(restored).toEqual(data)
    expect(restored.products[0].fiber).toBeNull()
    expect(restored.products[1].fiber).toBe(0)
    expect(restored.products[2].salt).toBe('<0.01')
    expect(restored.products[0].priceConfirmedAt).toBe(savedAt)
  })

  it('retains a valid UTC timestamp with whole-second precision', async () => {
    const data = sample()
    data.products[0].priceConfirmedAt = '2026-02-28T19:24:37Z'
    expect(await parseBackup(file(data))).toEqual(data)
  })

  it('exports only saved facts and settings in a file this version can read', async () => {
    const data = sample()
    data.categories.push({ id: 21, name: 'Tofu', basis: 'as sold', ...unknown })
    Object.assign(data.products[0], {
      ...unknown,
      category: 21,
      barcode: '0036000291452',
      name: 'Müller',
      priceConfirmedAt: null,
    })
    data.preferred = { 21: id }
    const link = { href: '', download: '', click: vi.fn(), remove: vi.fn() }
    const outgoing = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock')
    vi.stubGlobal('document', { createElement: () => link, body: { append: vi.fn() } })
    try {
      exportFile(data)
      expect(link.click).toHaveBeenCalledOnce()
      expect(link.download).toMatch(/\d{4}-\d{2}-\d{2}.*\.json$/)
      const json = new File([outgoing.mock.calls[0][0] as Blob], link.download)
      expect(await parseBackup(json)).toEqual(data)
    } finally {
      vi.unstubAllGlobals()
      outgoing.mockRestore()
    }
  })

  it('rejects duplicate package links including GTINs with different leading zeros', async () => {
    const saved = sample().products[0]
    const duplicate = { ...saved, id: crypto.randomUUID() }
    await expect(parseBackup(file({ products: [saved, duplicate] }))).rejects.toThrow()
    const products = [
      { ...saved, barcode: '036000291452' },
      { ...duplicate, starterId: null, barcode: '0036000291452' },
    ]
    await expect(parseBackup(file({ products }))).rejects.toThrow()
  })

  it('rejects malformed, oversized and invalid UTF-8 files', async () => {
    for (const bad of ['{', 'null', '[]', ' '.repeat(6 * 1024 * 1024) + (await file({}).text())]) {
      await expect(parseBackup(new File([bad], 'bad.json'))).rejects.toThrow()
    }
    const [prefix, suffix] = (await file({}).text()).split('ja! Skyr Natur')
    const corrupt = new File([prefix, new Uint8Array([0xff]), suffix], 'bad.json')
    await expect(parseBackup(corrupt)).rejects.toThrow()
  })

  it.each([
    { format: 'other' },
    { schemaVersion: 3 },
    { schemaVersion: 1 },
    { exportedAt: '2024-02-30T00:00:00.000Z' },
    { catalogVersion: null },
    { products: null },
    { categories: [] },
    { preferred: [] },
    { preferred: { 1: id } },
    { preferred: { 0: crypto.randomUUID() } },
    { preferred: { '00': id } },
    { draft: sample().products[0] },
    { consent: true },
    { products: [...sample().products, ...sample().products] },
    { categories: [...fresh().categories, fresh().categories[1]] },
  ])('rejects invalid metadata, shape or identity #%#', async (fields) => {
    await expect(parseBackup(file(fields))).rejects.toThrow()
  })

  it.each([
    { id: 'p01' },
    { category: -1 },
    { category: 99 },
    { name: ' ' },
    { grams: 0 },
    { priceCents: 0 },
    { priceCents: 1.99 },
    { priceCurrency: undefined },
    { priceCurrency: 'XYZ' },
    { priceConfirmedAt: '2025-03-01' },
    { protein: 0 },
    { protein: 101 },
    { protein: '10' },
    { kcal: 1001 },
    { kcal: -1 },
    { fiber: -1 },
    { salt: '<101' },
    { salt: '<0' },
    { salt: '<abc' },
    { diaas: 0 },
    { diaas: 301 },
    { diaasConfidence: 101 },
    { leucineMgPerG: 1001 },
    { leucineConfidence: -1 },
    { url: 'http://example.org' },
    { url: 'javascript:alert(1)' },
    { url: 'https://user:pass@example.org' },
    { url: 'https://' },
    { offerCents: 129 },
    { starterId: 'p99' },
    { barcode: '036000291453' },
    { barcode: 123 },
    { importedAt: '2021' },
    { origins: { label: { bad: true } } },
    { basis: '' },
    { notes: 0 },
  ])('rejects invalid product values %j', async (patch) => {
    await expect(parseBackup(file({ products: [{ ...sample().products[0], ...patch }] }))).rejects.toThrow()
  })

  it.each([
    { targetGrams: 0 },
    { currency: undefined },
    { currency: 'XYZ' },
    { targetGrams: 26 },
    { targetGrams: 65 },
    { sort: 'rating' },
    { weights: { price: 0, calories: 0, quality: 0 } },
    { weights: { price: 100, calories: 0 } },
    { weights: { price: 101, calories: 0, quality: 0 } },
  ])('rejects invalid settings %j', async (patch) => {
    await expect(parseBackup(file({ settings: { ...fresh().settings, ...patch } }))).rejects.toThrow()
  })

  it('rejects non-finite numeric values before serialization could convert them to null', () => {
    for (const value of [NaN, Infinity, -Infinity]) {
      const data = sample()
      data.products[0].diaas = value
      expect(() => validate(data)).toThrow()
    }
  })
})
