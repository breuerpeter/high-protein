import { expect, test } from '@playwright/test'
import { openSearch } from './navigation'

test('example sheets identify simulated prices and let shoppers try a threshold in one tap', async ({
  page,
}) => {
  await page.route('**/api/**', (route) => route.abort())
  await page.goto('/')
  const sheet = page.getByRole('dialog')
  await page.getByRole('button', { name: 'Prices to beat' }).click()
  await expect(sheet).not.toContainText('Date unknown')
  await expect(sheet).toContainText('example')
  await sheet.getByRole('button', { name: 'Try €0.97' }).click()
  await expect(sheet).toHaveCount(0)
  await page.getByText('All products', { exact: true }).click()
  await expect(sheet).not.toContainText('Rank by')
  await expect(sheet).not.toContainText('saved product')
  await expect(sheet.locator('.item').first()).toContainText('Arla Skyr Natur')
})

test('switching ranking criteria keeps the dial still and leaves the index in Head to head', async ({
  page,
}) => {
  await page.goto('/')
  const sort = page.getByLabel('Rank by')
  await expect(sort).toHaveValue('cost')
  await page.evaluate(() => document.fonts.ready)
  const positions = () =>
    page.evaluate(() =>
      ['.price-ruler', '.direct', '.limit', '.rankings', '.result-scopes', '.offer-actions'].map(
        (selector) => {
          const { y, height } = document.querySelector(selector)!.getBoundingClientRect()
          return [y, height]
        },
      ),
    )
  for (const [width, height] of [
    [320, 640],
    [390, 844],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    const baseline = await positions()
    for (const criterion of ['balanced', 'calories', 'cost']) {
      await sort.selectOption(criterion)
      await expect(sort).toHaveValue(criterion)
      expect(await positions(), width + ' ' + criterion).toEqual(baseline)
    }
  }
  await sort.selectOption('balanced')
  await expect(page.locator('.direct')).not.toContainText('Balanced index')
  await page.getByRole('button', { name: /Head to head/ }).click()
  await expect(page.getByRole('row', { name: /Balanced index/ }).locator('td')).toHaveText(['106.6', '100.0'])
})

test('Vernier keeps the money headline, threshold and both rank columns before a first save', async ({
  page,
}) => {
  await page.route('**/api/**', (route) => route.abort())
  await page.goto('/')
  await openSearch(page)
  await page.getByRole('searchbox').fill('Arla Skyr Natur')
  await page.locator('.product-row .item').first().click()
  const results = page.locator('.results')
  await expect(results.locator('.result-verdict')).toHaveText('Enter a price')
  await expect(results.locator('.result-scopes strong')).toHaveText(['—', '—'])
  await page.getByLabel('Offer price', { exact: true }).fill('1.10')
  // 450 g × 11% protein yields 49.5 g. €1.10 × 25 / 49.5 rounds to €0.56.
  await expect(results.locator('.result-verdict')).toHaveText('€0.56 per 25 g')
  await expect(results.getByText('Price to beat', { exact: true })).toBeVisible()
  await expect(results.getByText('Skyr', { exact: true })).toBeVisible()
  await expect(results.getByText('All products', { exact: true })).toBeVisible()
  await expect(results.locator('.result-scopes strong')).toHaveText(['—', '—'])
  await expect(results.getByLabel('Rank by')).toHaveValue('cost')
  await page.getByLabel('Protein target').selectOption('50')
  await expect(results.locator('.result-verdict')).toHaveText('€1.11 per 50 g')
  await results.getByLabel('Rank by').selectOption('balanced')
  await expect(results.getByLabel('Rank by')).toHaveValue('balanced')
  await expect(results.locator('.result-scopes strong')).toHaveText(['—', '—'])
  await expect(results.locator('.result-verdict')).toHaveText('€1.11 per 50 g')
})
