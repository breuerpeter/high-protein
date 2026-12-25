import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.route('https://api.frankfurter.dev/**', (route) => route.fulfill({ status: 503 }))
  await page.goto('/')
})

for (const [locale, currency, entry, formatted, afterTick] of [
  ['de-CH', 'CHF', '3,5', '3.50', '3.51'],
  ['fr-CA', 'CAD', '3.5', '3,50', '3,51'],
  ['en-NZ', 'NZD', '3,5', '3.50', '3.51'],
  ['ja-JP', 'JPY', '350', '350', '351'],
]) {
  test.describe(locale, () => {
    test.use({ locale })
    test('the sample, price field and ruler use the regional currency and number format', async ({
      page,
    }) => {
      const field = page.getByLabel('Offer price', { exact: true })
      const slider = page.getByRole('slider', { name: 'Adjust offer price' })
      await page.getByRole('button', { name: 'Settings' }).click()
      await expect(page.getByRole('combobox', { name: 'Currency' })).toHaveValue(currency)
      await page.getByRole('button', { name: 'Close', exact: true }).click()
      await expect(field).toHaveValue(currency === 'JPY' ? /^\d+$/ : /^\d+[.,]\d{2}$/)
      await page.evaluate(() => document.fonts.ready)
      const positions = () =>
        page
          .locator('.price-ruler,.result-unit,.slab,.against,.offer-actions')
          .evaluateAll((nodes) =>
            nodes.map((node) => [node.getBoundingClientRect().y, node.getBoundingClientRect().height]),
          )
      await expect(page.locator('.scoreboard,.ranked')).toHaveCount(0)
      await expect(page.locator('.against')).not.toContainText(new RegExp(afterSymbol(currency)))
      await page.locator('.answer').click()
      await expect(page.getByRole('dialog')).toContainText(
        new RegExp(afterSymbol(currency) + (currency === 'JPY' ? '150' : '1[.,]50')),
      )
      await page.getByRole('button', { name: 'Close', exact: true }).click()
      const initial = await positions()
      await field.fill(entry)
      await field.blur()
      await expect(field).toHaveValue(formatted)
      await expect(slider).toHaveAttribute(
        'aria-valuetext',
        new RegExp(afterSymbol(currency) + formatted.replace('.', '\\.')),
      )
      await slider.press('ArrowRight')
      await expect(field).toHaveValue(afterTick)
      expect(await positions()).toEqual(initial)
    })
  })
}

function afterSymbol(currency: string) {
  return currency === 'JPY' ? '¥' : currency + '\\s'
}

for (const locale of ['en', 'es-AR']) {
  test.describe(locale, () => {
    test.use({ locale })
    test('an unresolved currency can be explicitly set to EUR and changed later', async ({ page }) => {
      const settings = page.getByRole('button', { name: 'Settings', exact: true })
      const close = page.getByRole('button', { name: 'Close', exact: true })
      const currency = page.getByRole('dialog').getByRole('combobox', { name: 'Currency' })
      await settings.click()
      await expect(currency).toHaveValue('')
      for (const code of ['EUR', 'GBP']) {
        await currency.selectOption(code)
        await close.click()
        await expect(currency).toHaveCount(0)
        await page.reload()
        await settings.click()
        await expect(currency).toHaveValue(code)
      }
    })
  })
}
