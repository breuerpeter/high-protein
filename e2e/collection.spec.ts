import { enterPack } from './labels'
import { expect, test, type Page } from '@playwright/test'
import { expectEmptyFooter, expectSoloFooter, openSearch } from './navigation'
import { readFile } from 'node:fs/promises'
import type { Data } from '../src/model'

const click = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click()
const input = (page: Page, name: string) => page.getByLabel(name, { exact: true })
const price = (page: Page) => input(page, 'Offer price')
const rows = (page: Page) => page.locator('.product-row')

async function open(page: Page, name: string) {
  await openSearch(page)
  await page.getByRole('searchbox').fill(name)
  const item = rows(page).filter({ hasText: name }).locator('.item')
  await expect(item).toHaveCount(1)
  await item.click()
}

async function savePack(page: Page, name = 'ja! Skyr Natur', amount = '1.29', preferred = false) {
  await enterPack(page, name)
  await expect(price(page)).toHaveValue('')
  await price(page).fill(amount)
  await click(page, preferred ? 'Make preferred' : 'Save product')
  await expect(page.locator('.price-caption')).toHaveText('Saved')
}

type Backup = Data & { format: string; schemaVersion: number; exportedAt: string }
async function exportBackup(page: Page): Promise<Backup> {
  await click(page, 'Settings')
  const download = page.waitForEvent('download')
  await click(page, 'Export backup')
  const file = await download
  expect(file.suggestedFilename()).toMatch(/^proteinz-\d{4}-\d{2}-\d{2}\.json$/)
  const backup = JSON.parse(await readFile(await file.path(), 'utf8'))
  await click(page, 'Close')
  return backup
}

async function preview(page: Page, backup: Backup) {
  await page.locator('input[type=file]').setInputFiles({
    name: 'collection.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  })
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('offline barcode entry, private drafts, invalid restore, reset and recovery', async ({
  context,
  page,
}) => {
  await expect(page.getByTitle('Ready offline', { exact: true }).first()).toBeVisible()
  await context.setOffline(true)
  await page.reload()
  const requests: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/api/')) requests.push(request.url())
  })
  await click(page, 'Add first product')
  await input(page, 'Barcode').fill('034000470693')
  await click(page, 'Use barcode')
  await expect(input(page, 'Protein on the label')).toBeVisible()
  await click(page, 'Full label')
  await expect(input(page, 'Barcode')).toHaveValue('034000470693')
  await page
    .getByRole('combobox', { name: 'Category', exact: true })
    .selectOption({ label: 'Whey concentrate' })
  await input(page, 'Usable grams').fill('1000')
  await input(page, 'Protein (g)').fill('80')
  await input(page, 'Energy (kcal)').fill('372')
  await price(page).fill('18,75')
  await expect(page.locator('.metrics')).toContainText('€0.59')
  await input(page, 'Name').fill('Vanille – Großpackung')
  await expect(page.getByRole('button', { name: 'Make preferred' })).toHaveCount(0)
  await click(page, 'Save product')
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await enterPack(page)
  await click(page, 'My Products')
  await click(page, 'Make preferred Vanille – Großpackung')
  await expect(page.getByRole('button', { name: 'Unset preferred Vanille – Großpackung' })).toBeVisible()
  await click(page, 'Close')

  await page.reload()
  await openSearch(page)
  await page.getByRole('searchbox').fill('00034000470693')
  await page.getByRole('searchbox').press('Enter')
  await expect(price(page)).toHaveValue('18.75')
  await price(page).fill('15')
  const backup = await exportBackup(page)
  expect(backup).toMatchObject({
    format: 'protein-compare-collection',
    schemaVersion: 2,
    products: [{ name: 'Vanille – Großpackung', barcode: '034000470693', priceCents: 1875, category: 4 }],
    preferred: { 4: backup.products[0].id },
  })
  expect(backup.categories).toHaveLength(14)
  expect(backup.categories).toContainEqual(expect.objectContaining({ name: 'Other', diaas: null }))
  expect(Object.keys(backup).sort()).toEqual([
    'catalogVersion',
    'categories',
    'exportedAt',
    'format',
    'preferred',
    'products',
    'schemaVersion',
    'settings',
  ])
  await expect(price(page)).toHaveValue('15.00')
  await click(page, 'Reset price')
  await click(page, 'Settings')
  await preview(page, { ...backup, preferred: { 0: backup.products[0].id } })
  await expect(page.getByText(/missing or belongs to another category/)).toBeVisible()
  await click(page, 'Close')
  expect((await exportBackup(page)).products).toEqual(backup.products)
  await click(page, 'Settings')
  page.once('dialog', (dialog) => dialog.accept())
  await click(page, 'Reset personal data')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expectEmptyFooter(page)
  expect((await exportBackup(page)).products).toEqual([])
  await click(page, 'Settings')
  await preview(page, backup)
  await expect(page.getByRole('dialog')).toContainText(/1 product/)
  page.once('dialog', (dialog) => dialog.accept())
  await click(page, 'Restore backup')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.reload()
  await expectSoloFooter(page)
  const restored = await exportBackup(page)
  expect(restored.products).toEqual(backup.products)
  expect(restored.preferred).toEqual(backup.preferred)
  expect(restored.settings).toEqual(backup.settings)
  expect(requests).toEqual([])
})

test('personal collections and preferences stay in their own browser profiles', async ({ browser, page }) => {
  await enterPack(page)
  await savePack(page, 'ja! Skyr Natur', '1.29', true)
  const other = await browser.newContext()
  try {
    const separate = await other.newPage()
    await separate.goto(page.url())
    await expectEmptyFooter(separate)
    const empty = await exportBackup(separate)
    expect(empty.products).toEqual([])
    expect(empty.preferred).toEqual({})
  } finally {
    await other.close()
  }
  await page.reload()
  await click(page, 'My Products')
  await expect(rows(page)).toHaveCount(2)
  await expect(page.getByRole('button', { name: 'Unset preferred ja! Skyr Natur' })).toBeVisible()
})

test('a single saved product can reset and update without ever comparing with itself', async ({ page }) => {
  await savePack(page)
  const before = await exportBackup(page)
  const saved = before.products[0]
  expect(saved.priceConfirmedAt).toMatch(/Z$/)
  await open(page, 'ja! Skyr Natur')
  await expect(price(page)).toHaveValue('1.29')
  await price(page).fill('0.99')
  await expect(page.locator('.price-caption')).toContainText('From €1.29')
  await expect(page.locator('.metrics')).toContainText('€0.47')
  const comparisons = page.locator('.slab,.ruler-ticks .goal,.scoreboard')
  await expect(comparisons).toHaveCount(0)
  await click(page, 'Reset price')
  await expect(price(page)).toHaveValue('1.29')
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await expect(comparisons).toHaveCount(0)
  await price(page).fill('0.99')
  await click(page, 'Reset price')
  expect((await exportBackup(page)).products).toEqual(before.products)
  await open(page, 'ja! Skyr Natur')
  await price(page).fill('0.99')
  const update = page.getByRole('button', { name: /Update saved price/ })
  await update.click()
  await expect(page.getByRole('status')).toContainText('€1.29 → €0.99')
  await expect(comparisons).toHaveCount(0)
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await expect(update).toHaveCount(0)
  await expect(price(page)).toBeEditable()
  await page.reload()
  const after = await exportBackup(page)
  expect(after.products).toHaveLength(1)
  expect(after.products[0]).toMatchObject({ id: saved.id, priceCents: 99 })
  expect(after.products[0].priceConfirmedAt).not.toEqual(saved.priceConfirmedAt)
  expect(after.preferred).toEqual(before.preferred)
})

test('editing a label, moving a favorite and deleting it never promote another item', async ({ page }) => {
  await savePack(page)
  await savePack(page, 'Arla Skyr Natur', '1.99')
  await click(page, 'My Products')
  await click(page, 'Make preferred ja! Skyr Natur')
  await expect(page.getByRole('button', { name: 'Unset preferred ja! Skyr Natur' })).toBeVisible()
  await click(page, 'Close')
  const before = await exportBackup(page)
  await click(page, 'My Products')
  await rows(page).filter({ hasText: 'ja! Skyr Natur' }).locator('.item').click()
  await price(page).fill('0.99')
  await click(page, 'Edit label')
  await expect(price(page)).toHaveCount(0)
  await page.getByRole('combobox', { name: 'Category', exact: true }).selectOption({ label: 'Low-fat quark' })
  await input(page, 'Name').fill('Corrected label')
  await click(page, 'Save details')
  await expect(price(page)).toHaveValue('0.99')
  await expect(page.locator('.price-caption')).toContainText('From €1.29')
  const moved = await exportBackup(page)
  expect(moved.preferred).toEqual({})
  expect(moved.products).toHaveLength(2)
  expect(moved.products.find((p) => p.name === 'Corrected label')).toMatchObject({
    id: before.products[0].id,
    category: 1,
    priceCents: 129,
    priceConfirmedAt: before.products[0].priceConfirmedAt,
  })
  await click(page, 'Reset price')
  await click(page, 'My Products')
  await click(page, 'Make preferred Corrected label')
  await click(page, 'Unset preferred Corrected label')
  await click(page, 'Make preferred Corrected label')
  await expect(page.getByRole('button', { name: 'Unset preferred Corrected label' })).toBeVisible()
  await rows(page).filter({ hasText: 'Corrected label' }).locator('.item').click()
  await click(page, 'Edit label')
  page.once('dialog', (d) => d.dismiss())
  await click(page, 'Delete product')
  await expect(input(page, 'Name')).toHaveValue('Corrected label')
  page.once('dialog', (d) => d.accept())
  await click(page, 'Delete product')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.dial h1')).toHaveText('Arla Skyr Natur')
  await expectSoloFooter(page)
  const remaining = await exportBackup(page)
  expect(remaining.preferred).toEqual({})
  expect(remaining.products).toEqual([before.products[1]])
})

test('manual entry checks bounds, creates a category and distinguishes a multipack', async ({ page }) => {
  await openSearch(page)
  await click(page, 'Enter manually')
  await click(page, 'Full label')
  await click(page, 'New')
  await input(page, 'Category name').fill('Protein snacks')
  await input(page, 'Usable grams').fill('100')
  await input(page, 'Protein (g)').fill('101')
  await input(page, 'Energy (kcal)').fill('200')
  await price(page).fill('1,25')
  await expect(page.getByRole('button', { name: 'Save product' })).toBeDisabled()
  await input(page, 'Protein (g)').fill('25')
  await click(page, 'Save product')
  await expect(page.getByText('Enter a name before saving.')).toBeVisible()
  await input(page, 'Name').fill('Protein snack')
  await input(page, 'Barcode').fill('96385074')
  await input(page, 'Salt (g)').fill('<0,01')
  await input(page, 'Fiber (g)').fill('0')
  await input(page, 'Source URL (HTTPS)').fill('http://example.org')
  await click(page, 'Save product')
  await expect(page.getByText(/Enter a valid HTTPS link/)).toBeVisible()
  await input(page, 'Source URL (HTTPS)').fill('https://example.org')
  await click(page, 'Save product')
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  const single = await exportBackup(page)
  expect(single.categories).toHaveLength(15)
  const category = single.categories.find((c) => c.name === 'Protein snacks')!
  expect(category.diaas).toBeNull()
  expect(single.products[0]).toMatchObject({
    category: category.id,
    salt: '<0.01',
    fiber: 0,
    diaas: null,
    barcode: '96385074',
    priceCents: 125,
  })

  await open(page, 'Protein snack')
  await click(page, 'Edit label')
  await input(page, 'Usable grams').fill('300')
  await expect(page.getByRole('button', { name: 'Save details' })).toBeDisabled()
  await expect(page.getByRole('button', { name: /New variant|Copy for another size/ })).toHaveCount(0)
  await click(page, 'Correct existing pack')
  await expect(page.getByRole('button', { name: 'Save details' })).toBeEnabled()
  await click(page, 'Close')
  await click(page, 'Add product')
  await click(page, 'Scan barcode')
  await click(page, 'Copy for another size')
  await expect(input(page, 'Usable grams')).toBeFocused()
  await expect(input(page, 'Usable grams')).toHaveValue('')
  await expect(input(page, 'Barcode')).toHaveValue('')
  await expect(price(page)).toHaveValue('')
  await input(page, 'Usable grams').fill('300')
  await price(page).fill('3.50')
  await click(page, 'Save product')
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  const multi = await exportBackup(page)
  expect(multi.products).toHaveLength(2)
  expect(multi.products[0]).toEqual(single.products[0])
  expect(multi.products[1].id).not.toEqual(single.products[0].id)
  expect(multi.products[1]).toMatchObject({ barcode: '', grams: 300, priceCents: 350, category: category.id })
  await click(page, 'My Products')
  await expect(input(page, 'Filter products')).toHaveCount(0)
  await expect(rows(page)).toHaveCount(2)
})

test('filters stay local to My Products and a selected peer survives price edits', async ({ page }) => {
  await savePack(page)
  await savePack(page, 'Arla Skyr Natur', '1.99')
  await savePack(page, 'Speisequark', '1.19')
  await savePack(page, 'Hähnchen-Brustfilet', '6.79')
  await click(page, 'My Products')
  await click(page, 'Make preferred ja! Skyr Natur')
  await expect(input(page, 'Filter products').locator('optgroup')).toHaveCount(0)
  await input(page, 'Filter products').selectOption({ label: 'Low-fat quark' })
  await expect(rows(page)).toHaveCount(1)
  await input(page, 'Filter products').selectOption('0')
  await expect(rows(page)).toHaveCount(2)
  await rows(page).filter({ hasText: 'Arla Skyr Natur' }).locator('.item').click()
  await price(page).fill('1.10')
  const scope = page.locator('.rank-list')
  const active = page.locator('.rank-current')
  await expect(active).toContainText('Arla Skyr Natur')
  await expect(active).toContainText('2 of 4')
  await click(page, 'Skyr')
  await expect(active).toContainText('1 of 2')
  await expect(scope.getByRole('button')).toHaveCount(1)
  await expect(input(page, 'Rank by')).toBeVisible()
  await click(page, 'All products')
  await expect(scope.getByRole('button')).toHaveCount(3)
  await expect(scope.getByText('Arla Skyr Natur')).toHaveCount(0)
  await scope.getByRole('button', { name: /Speisequark/ }).click()
  const comparison = page.locator('.slab')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.locator('.answer').click()
  await expect(page.getByRole('dialog', { name: 'Head to head' })).toContainText(
    '€0.11 less to reach break-even.',
  )
  await click(page, 'Close')
  await price(page).fill('0.99')
  await expect(comparison).toContainText('Speisequark')
  await expect(page.locator('.verdict')).toHaveText('Same cost')
  await price(page).fill('0.97')
  await page.locator('.answer').click()
  await expect(page.getByRole('dialog')).toContainText('Already cheaper')
  await click(page, 'Close')
  await expect(page.getByText('1 of 4')).toBeVisible()
  await price(page).fill('0.99')
  await expect(scope.getByRole('button')).toHaveCount(2)
  await expect(scope.getByText('Arla Skyr Natur')).toHaveCount(0)
  const pinned = page.locator('.rank-reference')
  await expect(pinned).toContainText('Speisequark')
  await expect(pinned.locator('.reference-rank')).toHaveText('1 of 4')
  await expect(scope.getByText(/Speisequark/)).toHaveCount(0)
  await click(page, 'Skyr')
  await expect(pinned).toContainText('Speisequark')
  await expect(pinned.locator('.reference-rank')).toBeEmpty()
  await expect(active).toContainText('1 of 2')
  await scope.getByRole('button', { name: /Compare against ja! Skyr Natur/ }).click()
  await expect(pinned).toContainText('ja! Skyr Natur')
  await expect(pinned.locator('.reference-rank')).toHaveText('2 of 2')
  await expect(scope.getByRole('button')).toHaveCount(0)
  await click(page, 'All products')
  await expect(scope.getByRole('button')).toHaveCount(2)
  await expect(scope.getByRole('button', { name: /Compare against .*Speisequark/ })).toBeEnabled()
  await expect(comparison).toContainText('ja! Skyr Natur')
  await input(page, 'Protein target').selectOption('50')
  await expect(page.locator('.metrics')).toContainText('€1.00')
  await expect(page.locator('.metrics')).toContainText('286')
  await expect(page.locator('.metrics')).toContainText('455')
  await expect(comparison).toContainText('€1.20')
  await expect(page.getByText('1 of 4')).toBeVisible()
  await click(page, 'Make preferred')
  await expect(page.getByRole('button', { name: 'Unset preferred', exact: true })).toBeVisible()
  await expect(price(page)).toHaveValue('0.99')
  const backup = await exportBackup(page)
  expect(backup.settings.targetGrams).toBe(50)
  const arla = backup.products.find((p) => p.name === 'Arla Skyr Natur')!
  expect(backup.preferred).toEqual({ 0: arla.id })
  expect(arla.priceCents).toBe(199)
  expect(backup.products).toHaveLength(4)
})

test('two tabs require a review before saving an offer against a newer collection', async ({
  context,
  page,
}) => {
  await enterPack(page, 'Arla Skyr Natur')
  await price(page).fill('1.10')
  const other = await context.newPage()
  await other.goto('/')
  await savePack(other, 'ja! Skyr Natur', '1.29', true)
  await click(page, 'Save product')
  await expect(page.getByText(/Saved products changed in another tab/)).toBeVisible()
  await expect(price(page)).toHaveValue('1.10')
  expect((await exportBackup(other)).products).toHaveLength(1)
  await click(page, 'Review changes')
  await page.getByRole('button', { name: /Compare against ja! Skyr Natur/ }).click()
  await expect(page.locator('.answer')).toHaveAccessibleName(/€0.05 cheaper · 10 fewer kcal/)
  await click(page, 'Save product')
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  const backup = await exportBackup(page)
  expect(backup.products).toHaveLength(2)
  expect(backup.products.map((p) => p.priceCents).sort()).toEqual([110, 129])
  expect(backup.preferred).toEqual({ 0: backup.products.find((p) => p.name === 'ja! Skyr Natur')!.id })
})

test('custom balanced weights reject all zero, affect only the index and persist', async ({ page }) => {
  await savePack(page)
  await enterPack(page, 'Arla Skyr Natur')
  await price(page).fill('1.10')
  await click(page, 'My Products')
  await input(page, 'Sort by').selectOption('balanced')
  await click(page, 'Close')
  await expect(page.getByRole('region', { name: 'Comparing with ja! Skyr Natur' })).toBeVisible()
  await expect(input(page, 'Rank by')).toHaveCount(0)
  const comparison = page.locator('.slab')
  const index = page.getByRole('row', { name: /Balanced index/ }).locator('td')
  await page.getByRole('button', { name: /Head to head/ }).click()
  await expect(index).toHaveText(['106.6', '100.0'])
  await click(page, 'Close')
  await click(page, 'Settings')
  const settings = page.getByRole('dialog')
  const slider = (name: RegExp) => settings.getByRole('slider', { name })
  await expect(settings.getByRole('button', { name: /Apply weights|Reset weights/ })).toHaveCount(0)
  for (const name of [/Price/, /Calories/, /Quality/]) await slider(name).fill('0')
  await expect(settings.getByRole('alert')).toContainText('positive weight')
  await slider(/Price/).fill('100')
  await expect(settings.getByRole('alert')).toHaveCount(0)
  await click(page, 'Close')
  await expect(settings).toHaveCount(0)
  // Price-only utility is 45 g/€ divided by (53 g / €1.29), scaled to 100.
  await page.getByRole('button', { name: /Head to head/ }).click()
  await expect(index).toHaveText(['109.5', '100.0'])
  await click(page, 'Close')
  await expect(page.locator('.answer')).toHaveAccessibleName(/€0.05 cheaper · 10 fewer kcal/)
  await expect(comparison).toContainText('€1.20')
  await page.reload()
  expect((await exportBackup(page)).settings).toMatchObject({
    sort: 'balanced',
    weights: { price: 100, calories: 0, quality: 0 },
  })
  await click(page, 'Settings')
  await click(page, 'Reset weights')
  await expect(settings.getByRole('button', { name: 'Reset weights' })).toHaveCount(0)
  await click(page, 'Close')
  await expect(settings).toHaveCount(0)
  await page.reload()
  expect((await exportBackup(page)).settings).toMatchObject({
    sort: 'balanced',
    weights: { price: 40, calories: 40, quality: 20 },
  })
})

test('rapid slider changes and currency survive closing even if the last mix is all zero', async ({
  page,
}) => {
  await page.route('https://api.frankfurter.dev/**', (route) =>
    route.fulfill({ json: [{ base: 'EUR', quote: 'USD', rate: 1.25, date: '2024-02-29' }] }),
  )
  await click(page, 'Settings')
  const slider = (name: string) => page.getByRole('slider', { name, exact: true })
  await slider('Price').fill('0')
  await slider('Calories').fill('0')
  await page.getByRole('combobox', { name: 'Currency' }).selectOption('USD')
  await slider('Quality').fill('83')
  await slider('Quality').fill('0')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.reload()
  expect((await exportBackup(page)).settings).toMatchObject({
    currency: 'USD',
    weights: { price: 0, calories: 0, quality: 83 },
  })
})
test('concurrent edits to the same label require a decision and can reload without losing the price', async ({
  page,
  context,
}) => {
  await savePack(page)
  const other = await context.newPage()
  await other.goto('/')
  for (const tab of [page, other]) {
    await open(tab, 'ja! Skyr Natur')
    if (tab === page) await price(page).fill('0.99')
    await click(tab, 'Edit label')
  }
  await input(page, 'Energy (kcal)').fill('68')
  await input(other, 'Protein (g)').fill('10.9')
  await click(other, 'Save details')
  await expect(other.locator('.product-title')).toContainText('10.9 g protein')
  await click(page, 'Save details')
  await expect(page.getByText(/Saved products changed in another tab/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save details' })).toBeDisabled()
  await click(page, 'Reload latest label')
  await expect(price(page)).toHaveValue('0.99')
  await expect(page.locator('.product-title')).toContainText('10.9 g protein')
  await click(page, 'Edit label')
  await input(page, 'Energy (kcal)').fill('68')
  await click(page, 'Save details')
  await expect(price(page)).toHaveValue('0.99')
  expect((await exportBackup(page)).products[0]).toMatchObject({ kcal: 68, protein: 10.9, priceCents: 129 })
})
