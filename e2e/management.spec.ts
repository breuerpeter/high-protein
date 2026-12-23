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

test('My Products expands actions under just one product and collapses with the same button', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 })
  await page.goto('/')
  await save(page, 'Arla Skyr Natur', '1.10')
  await save(page, 'ja! Skyr Natur', '1.29')
  await button(page, 'My Products').click()
  const mine = page.getByRole('dialog', { name: 'My Products' })
  const first = button(page, 'Manage Arla Skyr Natur')
  const second = button(page, 'Manage ja! Skyr Natur')
  await first.press('Enter')
  await expect(page.locator('dialog[open]')).toHaveCount(1)
  await expect(mine.getByText('Per 25 g protein', { exact: true })).toBeVisible()
  await expect(first).toHaveAttribute('aria-expanded', 'true')
  const actions = mine.getByRole('group', { name: 'Arla Skyr Natur' })
  await expect(actions.getByRole('button')).toHaveText(['Checked today', 'Edit', 'Delete'])
  const row = mine.locator('.product-row').filter({ has: first })
  expect(await row.evaluate((el) => el.nextElementSibling?.id)).toBe(
    await first.getAttribute('aria-controls'),
  )
  expect(await mine.evaluate((el) => el.scrollWidth)).toBeLessThanOrEqual(320)
  await second.click()
  await expect(first).toHaveAttribute('aria-expanded', 'false')
  await expect(actions).toHaveCount(0)
  await expect(second).toHaveAttribute('aria-expanded', 'true')
  await expect(mine.getByRole('group', { name: 'ja! Skyr Natur' })).toBeVisible()
  await second.press('Space')
  await expect(second).toHaveAttribute('aria-expanded', 'false')
  await expect(button(page, 'Checked today')).toHaveCount(0)
  await expect(second).toBeFocused()
})

test('a failed price check leaves the original amount and date visible for retry', async ({ page }) => {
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
  const manage = button(page, 'Manage ja! Skyr Natur')
  await manage.click()
  const row = page.locator('.product-row')
  await expect(row).toContainText('$1.61 (€1.29)')
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function () {
      IDBObjectStore.prototype.put = put
      throw new DOMException('Storage full', 'QuotaExceededError')
    }
  })
  await button(page, 'Checked today').click()
  const mine = page.getByRole('dialog', { name: 'My Products' })
  await expect(mine.getByRole('alert')).toContainText('Could not update the date')
  await expect(row).toContainText('Mar 2025')
  await button(page, 'Checked today').click()
  await expect(mine.getByRole('alert')).toHaveCount(0)
  await expect(row.getByRole('status')).toContainText('Checked today')
  await expect(row).toContainText('Apr 2025')
  await expect(manage).toBeFocused()
  await manage.click()
  await expect(row).toContainText('$1.61 (€1.29)')
})
