import { expect, test, type Page } from '@playwright/test'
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
  for (const [width, height] of [
    [320, 640],
    [390, 844],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    const baseline = await positions(page)
    const target = page.getByLabel('Protein target')
    await target.selectOption('50')
    await expect(page.locator('.limit')).toContainText('€1.19')
    expect(await positions(page), width + ' at 50 g').toEqual(baseline)
    await target.selectOption('25')
    await expect(page.locator('.limit')).toContainText('€1.18')
    for (const criterion of ['balanced', 'calories', 'cost']) {
      await sort.selectOption(criterion)
      await expect(sort).toHaveValue(criterion)
      expect(await positions(page), width + ' ' + criterion).toEqual(baseline)
    }
  }
  await sort.selectOption('balanced')
  await expect(page.locator('.direct')).not.toContainText('Balanced index')
  await page.getByRole('button', { name: /Head to head/ }).click()
  await expect(page.getByRole('row', { name: /Balanced index/ }).locator('td')).toHaveText(['106.6', '100.0'])
})

const price = (page: Page) => page.getByLabel('Offer price', { exact: true })
function positions(page: Page) {
  return page
    .locator(
      '.price-ruler, .result-unit, .direct, .result-verdict, .result-reference, .limit, .result-sort .picker, .result-scopes button, .offer-actions',
    )
    .evaluateAll((elements) =>
      elements.map((el) => {
        const { x, y, width, height } = el.getBoundingClientRect()
        return [x, y, width, height]
      }),
    )
}

test('choosing a peer returns to the dial and opens details only on a verdict tap', async ({ page }) => {
  await page.goto('/')
  await page.setViewportSize({ width: 320, height: 640 })
  await expect(page.locator('.ranking')).toHaveCount(2)
  await page.evaluate(() => document.fonts.ready)
  const baseline = await positions(page)
  const sheet = page.getByRole('dialog')
  await page.getByText('All products', { exact: true }).click()
  await sheet.getByRole('button', { name: /Speisequark/ }).click()
  await expect(sheet).toHaveCount(0)
  await expect(price(page)).toHaveValue('1.10')
  await expect(page.locator('.direct')).toContainText('Speisequark')
  await expect(page.locator('.limit')).toContainText('€0.97')
  expect(await positions(page)).toEqual(baseline)
  await page.getByRole('button', { name: /Head to head/ }).click()
  await expect(sheet).toHaveAccessibleName('Head to head')
  await expect(sheet).toContainText('Speisequark')
  await expect(sheet.getByRole('button')).toHaveCount(1)
  await expect(sheet.getByRole('button')).toHaveAccessibleName('Close')
  await page.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Back to preferred' }).click()
  await expect(page.locator('.direct')).toContainText('ja! Skyr Natur')
})

test('only meaningful controls appear with no products, a saved price or a peer in another category', async ({
  page,
}) => {
  await page.route('**/api/**', (route) => route.abort())
  await page.goto('/')
  await openSearch(page)
  await page.getByRole('searchbox').fill('Arla Skyr Natur')
  await page.locator('.product-row .item').first().click()
  const results = page.locator('.results')
  await expect(results.locator('.result-verdict')).toHaveText('Enter a price')
  await expect(results.locator('.limit, .rankings')).toHaveCount(0)
  await page.evaluate(() => document.fonts.ready)
  const noPeers = await positions(page)
  await price(page).fill('1.10')
  expect(await positions(page)).toEqual(noPeers)
  // 450 g × 11% protein yields 49.5 g. €1.10 × 25 / 49.5 rounds to €0.56.
  await expect(results.locator('.result-verdict')).toHaveText('€0.56 per 25 g')
  await expect(results.locator('.limit, .rankings')).toHaveCount(0)
  await page.getByRole('button', { name: 'Save product', exact: true }).click()
  await expect(results.locator('.limit')).toContainText('€1.08')
  await expect(results.getByLabel('Rank by')).toHaveCount(0)
  await expect(results.locator('.result-scopes')).toHaveCount(0)
  await openSearch(page)
  await page.getByRole('searchbox').fill('Speisequark')
  await page.locator('.product-row .item').first().click()
  const ranks = results.locator('.result-scopes button')
  await expect(ranks).toHaveCount(1)
  await expect(ranks).toHaveAccessibleName(/All products.*—/)
  await expect(ranks).toHaveAccessibleDescription(/Complete the offer/)
  await ranks.click()
  const sheet = page.getByRole('dialog')
  await expect(sheet).toContainText('Complete the offer')
  await sheet.getByRole('button', { name: /Arla Skyr Natur/ }).click()
  await expect(sheet).toHaveCount(0)
  await expect(results.locator('.direct')).toContainText('Arla Skyr Natur')
  await expect(results.locator('.limit')).toContainText('€')
  const oneScope = await positions(page)
  await price(page).fill('1.19')
  expect(await positions(page)).toEqual(oneScope)
  await expect(ranks).toContainText('1 of 2')
  await expect(results.getByLabel('Rank by')).toHaveValue('cost')
})

test('unavailable prices preserve both scopes, the valid threshold and a still dial', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.ranking')).toHaveCount(2)
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [320, 640],
    [390, 844],
    [900, 810],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    const baseline = await positions(page)
    const labels = () =>
      page.locator('.metrics span').evaluateAll((elements) =>
        elements.map((el) => {
          const { x, y } = el.getBoundingClientRect()
          return [x, y]
        }),
      )
    const labelPositions = await labels()
    for (const [amount, cost] of [
      ['0.78', '€0.39'],
      ['1.20', '€0.61'],
      ['1.42', '€0.72'],
      ['1980000000000', '€1000000000000.00'],
      ['', '—'],
      ['1.', '—'],
      ['0', '—'],
      ['1.10', '€0.56'],
    ]) {
      await price(page).fill(amount)
      await expect(page.locator('.limit')).toContainText('€1.18')
      await expect(page.locator('.metrics strong')).toHaveText(cost)
      if (cost === '—') {
        await expect(page.locator('.result-scopes strong')).toHaveText(['—', '—'])
      }
      expect(await positions(page), width + ' ' + amount).toEqual(baseline)
      expect(await labels(), width + ' ' + amount).toEqual(labelPositions)
    }
  }
})

test('nutrition groups label values under a single unit heading', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Nutrition & sources' }).click()
  const facts = page.getByRole('dialog')
  await expect(facts.getByRole('heading', { name: /per 100 g/i })).toHaveCount(1)
  await expect(facts.getByText('Salt', { exact: true })).toBeVisible()
  await expect(facts.getByText(/Not listed/i)).toContainText(
    /Fiber, Fat, Saturated fat, Carbohydrate, Sugars/i,
  )
  await expect(facts.getByText('Product details')).toHaveCount(0)
  await expect(facts.getByRole('link', { name: /Product source/ })).toBeVisible()
})

const click = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click()
async function saveSample(page: Page) {
  await page.goto('/')
  await click(page, 'Add product')
  await click(page, 'Use this example')
  await click(page, 'Save product')
  await expect(page.locator('.price-caption')).toHaveText('Saved')
}

test('the favorite picker opens directly from the dial, never inside Head to head', async ({ page }) => {
  await saveSample(page)
  const sheet = page.getByRole('dialog')
  await page.locator('.direct').click()
  await expect(sheet).toHaveAccessibleName('Head to head')
  await expect(sheet.getByRole('button', { name: 'Choose preferred' })).toHaveCount(0)
  await click(page, 'Close')
  await openSearch(page)
  await page.getByRole('searchbox').fill('ja! Skyr Natur')
  await page.locator('.product-row .item').first().click()
  await page.locator('.direct').click()
  await expect(sheet).toHaveAccessibleName('Choose preferred')
  await sheet.getByRole('button', { name: /Arla Skyr Natur/ }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.locator('.direct')).toContainText('Arla Skyr Natur')
})

test('one category shares one ranking during price entry, dragging and peer selection', async ({ page }) => {
  await saveSample(page)
  await openSearch(page)
  await page.getByRole('searchbox').fill('ja! Skyr Natur')
  await page.locator('.product-row .item').first().click()
  const rank = page.locator('.result-scopes button')
  await expect(rank).toHaveCount(1)
  await expect(rank).toHaveAccessibleName(/Skyr.*all products.*—/i)
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [320, 640],
    [390, 844],
    [900, 810],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    const baseline = await positions(page)
    for (const raw of ['0.97', '1.29', '', '1.', '1.29']) {
      await price(page).fill(raw)
      expect(await positions(page), width + ' at ' + raw).toEqual(baseline)
    }
    await expect(rank).toContainText('2 of 2')
    const slider = page.getByRole('slider', { name: 'Adjust offer price' })
    const rect = (await slider.boundingBox())!
    const x = rect.x + rect.width / 2
    const y = rect.y + rect.height * 0.8
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + rect.width * 0.4, y, { steps: 5 })
    await page.mouse.up()
    await expect(rank).toContainText('1 of 2')
    expect(await positions(page), width + ' after drag').toEqual(baseline)
  }
  await rank.click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.locator('.result-peers .item')).toHaveCount(2)
  await sheet.getByRole('button', { name: /Arla Skyr Natur/ }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.locator('.direct')).toContainText('Arla Skyr Natur')
})

test('nutrition retains zero, upper bounds and entered product details', async ({ page }) => {
  await saveSample(page)
  await click(page, 'Edit label')
  await page.getByText('Nutrients & quality').click()
  await page.getByLabel('Salt', { exact: true }).fill('<0.01')
  await page.getByLabel('Fiber', { exact: true }).fill('0')
  await page.getByText('Barcode & details', { exact: true }).click()
  await page.getByLabel('Notes', { exact: true }).fill('Sold chilled')
  await click(page, 'Save details')
  await click(page, 'Nutrition & sources')
  const facts = page.getByRole('dialog')
  await expect(facts.locator('dl > div').filter({ hasText: 'Salt' })).toContainText('<0.01 g')
  await expect(facts.locator('dl > div').filter({ hasText: 'Fiber' })).toContainText('0 g')
  await expect(facts.getByText('Sold chilled')).toBeVisible()
  await expect(facts.getByText('Barcode', { exact: true })).toHaveCount(0)
  await expect(facts.getByText('Retailer', { exact: true })).toHaveCount(0)
})

test('two sizes with the same name identify the comparison pack on the dial', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 })
  await saveSample(page)
  await click(page, 'Add product')
  await page.getByRole('button', { name: /Copy .*size/ }).click()
  await page.getByLabel('Usable grams').fill('900')
  await price(page).fill('2.20')
  await click(page, 'Save product')
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await page.locator('.result-scopes button').first().click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Arla Skyr Natur.*450 g/ })
    .click()
  const reference = page.locator('.direct')
  await expect(reference).toContainText('450 g')
  await expect(reference).toHaveAccessibleName(/450 g/)
  await expect(reference).toContainText('Arla Skyr Natur')
  expect(await reference.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
})
