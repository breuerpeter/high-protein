import { expect, test } from '@playwright/test'

test('the target lives on Compare, installation help is visible and offline readiness is quiet', async ({
  page,
  context,
}) => {
  await page.goto('/')
  const ready = page.getByTitle('Ready offline', { exact: true })
  await expect(ready).toBeVisible()
  await expect(ready).toHaveAccessibleName('Ready offline')
  await expect(ready).not.toContainText('Ready offline')
  await expect(page.getByRole('status')).toHaveCount(0)
  await expect(page.getByLabel('Protein target')).toBeVisible()
  await page.getByRole('button', { name: 'Settings' }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByLabel('Protein target')).toHaveCount(0)
  await expect(sheet.getByRole('heading', { name: 'Install this app' })).toBeVisible()
  await expect(sheet.getByText(/In Safari/)).toBeVisible()
  await expect(sheet.getByText(/In Chrome/)).toBeVisible()
  await page.getByRole('button', { name: 'Close' }).click()
  const position = () =>
    Promise.all(
      ['.dial', '.gear', '.price-box', '.price-ruler'].map((selector) =>
        page.locator(selector).boundingBox(),
      ),
    )
  const before = await position()
  await context.setOffline(true)
  const icon = ready.getByRole('button', { name: 'Offline', exact: true })
  await expect(icon).toBeVisible()
  await expect(icon).toHaveText('')
  const box = (await icon.boundingBox())!
  const gear = before[1]!
  expect(box.width).toBeGreaterThanOrEqual(44)
  expect(box.height).toBeGreaterThanOrEqual(44)
  expect(box.x).toBe(390 - gear.x - gear.width)
  expect(box.x + box.width).toBeLessThanOrEqual((await page.locator('h1').boundingBox())!.x)
  expect(Math.abs(box.y + box.height / 2 - gear.y - gear.height / 2)).toBeLessThan(2)
  expect(await position()).toEqual(before)
  await icon.click()
  await expect(page.getByRole('dialog', { name: 'Offline' })).toContainText('saved products')
  await page.getByRole('button', { name: 'Close' }).click()
  await context.setOffline(false)
  await expect(icon).toHaveCount(0)
  expect(await position()).toEqual(before)
})

test('offline setup failures can be retried in Settings without a banner', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.serviceWorker.register = async () => {
      throw new Error('registration blocked')
    }
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(page.getByRole('dialog')).toContainText('Offline setup incomplete')
  await expect(page.getByRole('button', { name: 'Retry offline setup' })).toBeVisible()
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.locator('main')).not.toContainText('Offline setup incomplete')
})

test('a failed slider write restores the saved mix in Settings and permits another attempt', async ({
  page,
}) => {
  await page.goto('/')
  const settings = page.getByRole('button', { name: 'Settings' })
  await settings.click()
  const sheet = page.getByRole('dialog', { name: 'Settings' })
  const price = sheet.getByRole('slider', { name: 'Price' })
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function () {
      IDBObjectStore.prototype.put = put
      throw new DOMException('Storage full', 'QuotaExceededError')
    }
  })
  await price.fill('85')
  await expect(sheet.getByRole('alert')).toBeVisible()
  await expect(price).toHaveValue('40')
  await price.fill('70')
  await expect(sheet.getByRole('alert')).toHaveCount(0)
  await sheet.getByRole('button', { name: 'Close' }).click()
  await expect(sheet).toHaveCount(0)
  await page.reload()
  await settings.click()
  await expect(price).toHaveValue('70')
})
