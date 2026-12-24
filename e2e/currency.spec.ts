import { expect, test, type Page } from '@playwright/test'
import { openSearch } from './navigation'
import { readFile } from 'node:fs/promises'

const feed = 'https://api.frankfurter.dev/v2/providers/ecb/rates'
const rates = [
  { base: 'EUR', quote: 'USD', rate: 1.25, date: '2024-02-29' },
  { base: 'EUR', quote: 'JPY', rate: 150, date: '2024-02-29' },
]
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const price = (p: Page) => p.getByLabel('Offer price', { exact: true })
async function switchTo(page: Page, code: string) {
  await button(page, 'Settings').click()
  const menu = page.getByRole('combobox', { name: 'Currency' })
  await expect(menu).toBeVisible()
  await menu.selectOption(code)
  await expect(menu).toHaveValue(code)
  await button(page, 'Close').click()
}
async function checkRateNotice(page: Page, text: string) {
  await button(page, 'Settings').click()
  await expect(page.getByRole('dialog', { name: 'Settings' })).toContainText(text)
  await button(page, 'Close').click()
  await expect(page.locator('main .rate-note')).toHaveCount(0)
}
async function open(page: Page, name: string) {
  await openSearch(page)
  await page.getByRole('searchbox').fill(name)
  await page.locator('.product-row').filter({ hasText: name }).locator('.item').click()
}
async function backup(page: Page) {
  await button(page, 'Settings').click()
  const download = page.waitForEvent('download')
  await button(page, 'Export backup').click()
  const file = await download
  await button(page, 'Close').click()
  return JSON.parse(await readFile(await file.path(), 'utf8'))
}
async function saveEuro(page: Page) {
  await page.goto('/')
  await open(page, 'ja! Skyr Natur')
  await price(page).fill('1.29')
  await button(page, 'Make preferred').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
}
test('switches price entry and comparisons while retaining originals after reload and offline', async ({
  page,
  context,
}) => {
  let requests = 0
  await page.route('https://api.frankfurter.dev/**', (route) => {
    expect(route.request().url()).toBe(feed)
    expect(route.request().method()).toBe('GET')
    requests++
    return route.fulfill({ json: rates })
  })
  await saveEuro(page)
  const original = await backup(page)
  expect(requests).toBe(0)
  await switchTo(page, 'USD')
  await checkRateNotice(page, 'ECB rates · 29 Feb 2024')
  await open(page, 'ja! Skyr Natur')
  await expect(price(page)).toHaveValue('1.61')
  await expect(page.locator('.slab,.ruler-ticks .goal')).toHaveCount(0)
  await price(page).fill('1.61')
  await button(page, 'Reset price').click()
  await expect(price(page)).toHaveValue('1.61')
  await expect(page.locator('.slab')).toHaveCount(0)
  await open(page, 'Arla Skyr Natur')
  await price(page).fill('1,25')
  await expect(page.locator('.metrics')).toContainText('$0.63')
  await page.getByRole('button', { name: /Compare against ja! Skyr Natur/ }).click()
  await expect(page.locator('.win')).toContainText('$1.48')
  await expect(page.locator('.slab')).toContainText('$0.13 cheaper')
  await page.locator('.answer').click()
  await expect(page.getByRole('dialog')).toContainText('Cheaper at $1.48')
  await expect(page.getByRole('dialog')).toContainText('$1.61 (€1.29)')
  await expect(page.getByRole('dialog')).not.toContainText('≈')
  await button(page, 'Close').click()
  await expect(page.getByText('1 of 2').first()).toBeVisible()
  expect(requests).toBe(1)
  await button(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  const updated = await backup(page)
  expect(updated.products[0]).toEqual(original.products[0])
  expect(updated.products[1]).toMatchObject({ priceCurrency: 'USD', priceCents: 125 })
  expect(updated.settings.currency).toBe('USD')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await context.setOffline(true)
  await page.reload()
  await checkRateNotice(page, 'Cached ECB rates · 29 Feb 2024')
  await button(page, 'My Products').click()
  await expect(page.locator('.product-row').first()).toContainText('$1.25')
  await button(page, 'Close').click()
  await switchTo(page, 'EUR')
  await button(page, 'My Products').click()
  await expect(page.locator('.product-row').first()).toContainText('€1.00')
  await expect(page.locator('.product-row').first()).not.toContainText('≈')
  await button(page, 'Close').click()
  expect((await backup(page)).products).toEqual(updated.products)
  expect(requests).toBe(1)
})

test('a provider outage keeps unconvertible products available and local entry usable', async ({ page }) => {
  await page.route(feed, (route) => route.fulfill({ status: 503 }))
  await saveEuro(page)
  await switchTo(page, 'USD')
  await checkRateNotice(page, 'Rates unavailable')
  await expect(page.locator('.price-caption')).toContainText('€1.29')
  await expect(page.getByRole('button', { name: /Confirm saved price|Update saved price/ })).toHaveCount(0)
  await button(page, 'My Products').click()
  await expect(page.locator('.product-row')).toContainText('€1.29')
  await button(page, 'Close').click()
  await open(page, 'Arla Skyr Natur')
  await price(page).fill('1.25')
  await expect(page.locator('.metrics')).toContainText('$0.63')
  await expect(page.locator('.scope')).toContainText('—')
  await page.getByRole('button', { name: /Compare against ja! Skyr Natur/ }).click()
  await expect(page.locator('.verdict')).toHaveText('Cost unavailable')
  const positions = () =>
    page
      .locator('.price-ruler,.result-unit,.answer,.win,.scoreboard,.ranked,.offer-actions')
      .evaluateAll((nodes) =>
        nodes.map((el) => [el.getBoundingClientRect().y, el.getBoundingClientRect().height]),
      )
  const before = await positions()
  await page.getByLabel('Rank by').selectOption('calories')
  await expect(page.getByText('1 of 2').first()).toBeVisible()
  await page.unroute(feed)
  await page.route(feed, (route) => route.fulfill({ json: rates }))
  await button(page, 'Settings').click()
  await button(page, 'Retry rates').click()
  await expect(page.getByRole('dialog')).toContainText('ECB rates · 29 Feb 2024')
  await button(page, 'Close').click()
  await expect(page.locator('.slab')).toContainText('$0.13 cheaper')
  expect(await positions()).toEqual(before)
  await expect(price(page)).toHaveValue('1.25')
})

test('whole yen pricing and changing settings during an unsaved offer preserve the entered currency', async ({
  page,
}) => {
  await page.route(feed, (route) => route.fulfill({ json: rates }))
  await saveEuro(page)
  await switchTo(page, 'JPY')
  await open(page, 'Arla Skyr Natur')
  await price(page).fill('150.5')
  await expect(button(page, 'Save product')).toBeDisabled()
  await price(page).fill('150')
  await page.getByRole('button', { name: /Compare against ja! Skyr Natur/ }).click()
  await expect(page.locator('.win')).toContainText('¥178')
  await switchTo(page, 'EUR')
  await expect(price(page)).toHaveValue('1.00')
  await expect(page.locator('.price-caption')).toHaveText('Entered ¥150')
  await button(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  expect((await backup(page)).products[1]).toMatchObject({ priceCurrency: 'JPY', priceCents: 15000 })
})

test('finishing a partial euro price after switching to yen keeps all digits in the original unit until blur', async ({
  page,
}) => {
  await page.route(feed, (route) => route.fulfill({ json: rates }))
  await saveEuro(page)
  await open(page, 'Arla Skyr Natur')
  await price(page).fill('1.')
  await switchTo(page, 'JPY')
  await checkRateNotice(page, 'ECB rates · 29 Feb 2024')
  await price(page).focus()
  await price(page).press('End')
  await price(page).pressSequentially('29')
  await expect(price(page)).toHaveValue('1.29')
  await price(page).blur()
  await expect(price(page)).toHaveValue('194')
  await button(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  expect((await backup(page)).products[1]).toMatchObject({ priceCents: 129, priceCurrency: 'EUR' })
})

test('My Products sorts the available prices before products without a quote', async ({ page }) => {
  await page.route(feed, (route) => route.fulfill({ status: 503 }))
  await saveEuro(page)
  await switchTo(page, 'USD')
  for (const [name, value] of [
    ['Arla Skyr Natur', '8'],
    ['Arla Der Cremige', '1.20'],
  ]) {
    await open(page, name)
    await price(page).fill(value)
    await button(page, 'Save product').click()
    await expect(page.locator('.price-caption')).toHaveText('Saved')
  }
  await button(page, 'My Products').click()
  await expect(page.locator('.product-row')).toHaveCount(3)
  await expect(page.locator('.product-row').first()).toContainText('Arla Der Cremige')
  await expect(page.locator('.product-row').last()).toContainText('€1.29')
})

test('a wider cost in rupiah keeps the price controls and verdict still in split view', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 750 })
  await page.route(feed, (route) =>
    route.fulfill({ json: [{ base: 'EUR', quote: 'IDR', rate: 18672, date: '2024-02-29' }] }),
  )
  await saveEuro(page)
  await open(page, 'Arla Skyr Natur')
  await price(page).fill('1.10')
  await button(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await page.getByRole('button', { name: /Compare against ja! Skyr Natur/ }).click()
  await switchTo(page, 'IDR')
  await expect(price(page)).toHaveValue('20539.20')
  await page.evaluate(() => document.fonts.ready)
  const positions = () =>
    page.evaluate(() =>
      ['.price-ruler', '.answer', '.win', '.commit-price'].map(
        (selector) => document.querySelector(selector)!.getBoundingClientRect().top,
      ),
    )
  await price(page).fill('20000.00')
  const baseline = await positions()
  // 60,000 × 25 g / 49.5 g per pack.
  await price(page).fill('60000.00')
  await expect(page.locator('.metrics')).toContainText('IDR 30303.03')
  expect(await positions()).toEqual(baseline)
  const grams = (await page.locator('.metrics span').last().boundingBox())!
  const chevron = (await page.locator('.metrics svg').boundingBox())!
  expect(chevron.y).toBeLessThan(grams.y + grams.height)
  expect(chevron.y + chevron.height).toBeGreaterThan(grams.y)
})

test('clearing and changing a converted offer keeps long saved captions and costs in their slots', async ({
  page,
}) => {
  await page.route(feed, (route) =>
    route.fulfill({ json: [{ base: 'EUR', quote: 'IDR', rate: 17500, date: '2024-02-29' }] }),
  )
  await saveEuro(page)
  await open(page, 'Bodylab Whey Protein Bio')
  await price(page).fill('64.90')
  await button(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await switchTo(page, 'IDR')
  await expect(price(page)).toHaveValue('1135750.00')
  await page.getByRole('button', { name: /Compare against ja! Skyr Natur/ }).click()
  await page.evaluate(() => document.fonts.ready)
  const geometry = () =>
    page
      .locator('.price-caption,.price-ruler,.result-unit,.answer,.win,.scoreboard,.ranked,.offer-actions')
      .evaluateAll((nodes) =>
        nodes.map((el) => {
          const { y, height } = el.getBoundingClientRect()
          return [el.className, y, height]
        }),
      )
  for (const width of [320, 375, 390, 900]) {
    await page.setViewportSize({ width, height: 640 })
    const initial = await geometry()
    for (const amount of ['', '1.', '999999999', '1135750.00']) {
      await price(page).fill(amount)
      expect.soft(await geometry(), width + ' at ' + amount).toEqual(initial)
    }
    await button(page, 'Reset price').click()
  }
})
