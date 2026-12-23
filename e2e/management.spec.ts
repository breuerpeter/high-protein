import { expect, test, type Page } from '@playwright/test'
import { openSearch } from './navigation'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

async function save(page: Page, name: string, price: string) {
  await openSearch(page)
  await page.getByRole('searchbox').fill(name)
  await page.locator('.product-row .item').filter({ hasText: name }).click()
  await page.getByLabel('Offer price', { exact: true }).fill(price)
  await button(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
}

test('My Products rows offer only selection and a favorite star', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 })
  await page.goto('/')
  await save(page, 'Arla Skyr Natur', '1.10')
  await save(page, 'ja! Skyr Natur', '1.29')
  await button(page, 'My Products').click()
  const mine = page.getByRole('dialog', { name: 'My Products' })
  const rows = mine.locator('.product-row')
  await expect(rows).toHaveCount(2)
  await expect(mine.getByText('Per 25 g protein', { exact: true })).toBeVisible()
  await expect(mine.getByRole('button', { name: /^(Manage |Delete|Checked today)/ })).toHaveCount(0)
  for (const row of await rows.all()) {
    await expect(row.getByRole('button')).toHaveCount(2)
    await expect(row.getByRole('button', { name: /^Make preferred / })).toBeVisible()
  }
  expect(await mine.evaluate((el) => el.scrollWidth)).toBeLessThanOrEqual(320)
  await button(page, 'Make preferred Arla Skyr Natur').press('Space')
  await expect(button(page, 'Unset preferred Arla Skyr Natur')).toBeVisible()
  await rows.filter({ hasText: 'Arla Skyr Natur' }).locator('.item').press('Enter')
  await expect(mine).toHaveCount(0)
  await expect(page.getByLabel('Offer price', { exact: true })).toHaveValue('1.10')
  await button(page, 'Edit label').click()
  await expect(button(page, 'Delete product')).toBeVisible()
})

test('converted rows show the original price and saved date without expanding', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 })
  await page.route('https://api.frankfurter.dev/**', (route) =>
    route.fulfill({ json: [{ base: 'EUR', quote: 'USD', rate: 1.25, date: '2025-03-10' }] }),
  )
  await page.clock.setFixedTime(new Date('2025-03-10T12:00:00Z'))
  await page.goto('/')
  await save(page, 'ja! Skyr Natur', '1.29')
  await button(page, 'Settings').click()
  await page.getByRole('combobox', { name: 'Currency' }).selectOption('USD')
  await button(page, 'Close').click()
  await page.clock.setFixedTime(new Date('2025-04-04T12:00:00Z'))
  await button(page, 'My Products').click()
  const row = page.locator('.product-row')
  await expect(row).toContainText('$1.61 (€1.29)')
  await expect(row).toContainText('10 Mar 2025')
  await expect(row.getByRole('button')).toHaveCount(2)
  expect(await row.evaluate((el) => el.scrollWidth)).toBeLessThanOrEqual(320)
})

test('deleting a filtered pack keeps the remaining product visible without search or filters', async ({
  page,
}) => {
  await page.goto('/')
  await save(page, 'Arla Skyr Natur', '1.10')
  await save(page, 'ja! Speisequark Magerstufe', '1.19')
  await button(page, 'My Products').click()
  const mine = page.getByRole('dialog', { name: 'My Products' })
  const rows = mine.locator('.product-row')
  const search = mine.getByRole('searchbox')
  const filter = mine.getByLabel('Filter products')
  await filter.selectOption('0')
  await search.fill('Arla')
  await expect(rows).toHaveCount(1)
  await expect(filter).toBeVisible()
  await rows.locator('.item').click()
  await button(page, 'Edit label').click()
  page.once('dialog', (d) => d.accept())
  await button(page, 'Delete product').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await button(page, 'My Products').click()
  await expect(search).toHaveCount(0)
  await expect(filter).toHaveCount(0)
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText('Speisequark')
  // 500 g × 11.8% yields 59 g of protein. €1.19 × 25 / 59 rounds to €0.50.
  await expect(rows.locator('.amount b')).toHaveText('€0.50')
  await mine.getByLabel('Show').selectOption('calories')
  await expect(rows.locator('.amount b')).toContainText('144 kcal')
  await rows.locator('.item').click()
  await expect(mine).toHaveCount(0)
  await button(page, 'Edit label').click()
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('ja! Speisequark Magerstufe')
})
