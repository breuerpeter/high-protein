import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const field = (page: Page, name: string) => page.getByLabel(name, { exact: true })
const section = (page: Page, name: string) => page.locator('summary').filter({ hasText: name })

async function savedLabel(page: Page) {
  await page.goto('/')
  await button(page, 'Add product').click()
  await button(page, 'Use this example').click()
  await button(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await field(page, 'Offer price').fill('0.78')
  await button(page, 'Edit label').click()
}

test('a short phone shows all essential label fields and save before scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await savedLabel(page)
  const sheet = page.getByRole('dialog')
  await expect(sheet).toBeVisible()
  expect(await sheet.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1)
  await expect(sheet.getByRole('textbox')).toHaveCount(4)
  await expect(sheet.getByRole('combobox')).toHaveCount(2)
  await expect(field(page, 'Barcode')).toBeHidden()
  for (const name of ['Name', 'Usable grams', 'Protein (g)', 'Energy (kcal)']) {
    await expect(field(page, name)).toBeInViewport({ ratio: 1 })
  }
  await expect(button(page, 'Save details')).toBeInViewport({ ratio: 1 })
  await expect(button(page, 'Delete product')).toBeInViewport({ ratio: 1 })
  await field(page, 'Protein (g)').fill('10')
  await button(page, 'Save details').click()
  await expect(field(page, 'Offer price')).toHaveValue('0.78')
  await expect(page.locator('.price-caption')).toContainText('Saved €1.10')
})

test('category creation is an integrated action with a neutral start and reversible focus', async ({
  page,
}) => {
  await page.goto('/')
  await button(page, 'Edit label').click()
  const create = button(page, 'New')
  await expect(create).toHaveCSS('border-top-width', '0px')
  const [rect, target] = await create.evaluate((button) => [
    button.parentElement!.querySelector('[data-slot="separator"]')!.getBoundingClientRect().toJSON(),
    button.getBoundingClientRect().toJSON(),
  ])
  expect(rect.height).toBeLessThan(target.height)
  expect(rect.y + rect.height / 2).toBeCloseTo(target.y + target.height / 2, 0)
  await create.click()
  const input = field(page, 'Category name')
  await expect(input).toBeFocused()
  await expect(input).not.toHaveAttribute('aria-invalid', 'true')
  await expect(button(page, 'Compare')).toBeDisabled()
  await input.press('Tab')
  await page.keyboard.press('Enter')
  await expect(field(page, 'Category')).toBeFocused()
  await expect(field(page, 'Category')).toHaveValue('0')
})

test('optional sections are peers and a collapsed invalid field stays discoverable', async ({ page }) => {
  await savedLabel(page)
  const nutrients = section(page, 'Nutrients & quality')
  const details = section(page, 'Barcode & details')
  await expect(nutrients).toBeVisible()
  await expect(details).toBeVisible()
  await nutrients.click()
  await expect(field(page, 'Barcode')).toBeHidden()
  await field(page, 'Salt').fill('110')
  await nutrients.click()
  await expect(nutrients).toContainText(/salt/i)
  await expect(button(page, 'Save details')).toBeDisabled()
  await details.click()
  await expect(field(page, 'Notes')).toBeVisible()
  await expect(field(page, 'DIAAS')).toBeHidden()
  await field(page, 'Notes').fill('Keep chilled')
  await nutrients.click()
  await field(page, 'Salt').fill('<0.01')
  await button(page, 'Save details').click()
  await expect(field(page, 'Offer price')).toHaveValue('0.78')
  await button(page, 'Edit label').click()
  await details.click()
  await expect(field(page, 'Notes')).toHaveValue('Keep chilled')
  await nutrients.click()
  await expect(field(page, 'Salt')).toHaveValue('<0.01')
})

test('a bad source link is revealed on save even when the section was closed', async ({ page }) => {
  await savedLabel(page)
  const details = section(page, 'Barcode & details')
  await expect(details).toBeVisible()
  await details.click()
  const link = field(page, 'Source URL (HTTPS)')
  await link.fill('http://example.org')
  await details.click()
  await button(page, 'Save details').click()
  await expect(link).toBeFocused()
  await expect(link).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByText(/Enter a valid HTTPS link/)).toBeVisible()
  await link.fill('https://example.org')
  await button(page, 'Save details').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('optional validation is visible above the action bar while typing', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await savedLabel(page)
  await section(page, 'Nutrients & quality').click()
  const diaas = field(page, 'DIAAS')
  await diaas.fill('0')
  await expect(diaas).toBeFocused()
  const issue = page.getByRole('alert')
  await expect(issue).toBeVisible()
  const bar = page.locator('.label-actions')
  await expect
    .poll(async () => {
      const message = (await issue.boundingBox())!
      return message.y + message.height <= (await bar.boundingBox())!.y
    })
    .toBe(true)
  await diaas.fill('110')
  await expect(issue).toHaveCount(0)
  await expect(button(page, 'Save details')).toBeEnabled()
})
