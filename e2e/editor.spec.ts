import { enterPack } from './labels'
import { expect, test, type Page } from '@playwright/test'
import { expectUncovered } from './navigation'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const field = (page: Page, name: string) => page.getByLabel(name, { exact: true })

async function savedLabel(page: Page) {
  await page.goto('/')
  await enterPack(page)
  await page.getByLabel('Offer price', { exact: true }).fill('1.10')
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
  expect(await sheet.evaluate((el) => el.scrollWidth)).toBeLessThanOrEqual(320)
  for (const name of [
    'Name',
    'Usable grams',
    'Protein (g)',
    'Energy (kcal)',
    'Fat (g)',
    'Saturated fat (g)',
  ]) {
    await expectUncovered(field(page, name))
  }
  await expect(button(page, 'Save details')).toBeInViewport({ ratio: 1 })
  await expectUncovered(button(page, 'Delete product'))
  await field(page, 'Protein (g)').fill('10')
  await expectUncovered(button(page, 'Save details'))
  await button(page, 'Save details').click()
  await expect(field(page, 'Offer price')).toHaveValue('0.78')
  await expect(page.locator('.price-caption')).toContainText('From €1.10')
})

test('category creation is an integrated action with a neutral start and reversible focus', async ({
  page,
}) => {
  await page.goto('/')
  await enterPack(page)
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
  await expect(button(page, 'Use label')).toBeDisabled()
  await input.press('Tab')
  await page.keyboard.press('Enter')
  await expect(field(page, 'Category')).toBeFocused()
  await expect(field(page, 'Category')).toHaveValue('0')
})

test('one continuous label shows all eight per-100 g values above Save at phone width', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await savedLabel(page)
  const dialog = page.getByRole('dialog')
  await expect(dialog.locator('details, summary, [aria-expanded]')).toHaveCount(0)
  const nutrition = dialog.getByRole('group', { name: 'Per 100 g', exact: true })
  const names = [
    'Protein (g)',
    'Energy (kcal)',
    'Fat (g)',
    'Saturated fat (g)',
    'Carbohydrate (g)',
    'Sugars (g)',
    'Fiber (g)',
    'Salt (g)',
  ]
  const values = nutrition.getByRole('textbox')
  await expect(values).toHaveCount(names.length)
  for (const [i, name] of names.entries()) {
    await expect(values.nth(i)).toHaveAccessibleName(name)
    await expectUncovered(values.nth(i))
  }
  for (const name of [
    'DIAAS',
    'DIAAS confidence (%)',
    'Leucine (mg/g protein)',
    'Leucine confidence (%)',
    'Barcode',
    'Brand',
    'Retailer',
    'Source URL (HTTPS)',
    'Notes',
  ]) {
    await expect(field(page, name)).toBeVisible()
  }
  await field(page, 'Notes').fill('Refrigerate')
  await expectUncovered(field(page, 'Notes'))
  await expectUncovered(button(page, 'Save details'))
  await expectUncovered(button(page, 'Close'))
})

test('changing a saved weight reveals the decision beside the pack', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await savedLabel(page)
  await field(page, 'Usable grams').fill('500')
  await expect(button(page, 'Save details')).toBeDisabled()
  await expectUncovered(button(page, 'Correct existing pack'))
  await button(page, 'Correct existing pack').click()
  await expect(button(page, 'Save details')).toBeEnabled()
})

test('a label keeps zero, a missing value, an upper bound and notes across one save', async ({ page }) => {
  await savedLabel(page)
  await field(page, 'Salt (g)').fill('110')
  await expect(field(page, 'Salt (g)')).toHaveAttribute('aria-invalid', 'true')
  await expect(button(page, 'Save details')).toBeDisabled()
  await field(page, 'Notes').fill('Keep chilled')
  await field(page, 'Fiber (g)').fill('0')
  await field(page, 'Salt (g)').fill('<0.01')
  await button(page, 'Save details').click()
  await expect(field(page, 'Offer price')).toHaveValue('0.78')
  await button(page, 'Edit label').click()
  await expect(field(page, 'Notes')).toHaveValue('Keep chilled')
  await expect(field(page, 'Fiber (g)')).toHaveValue('0')
  await expect(field(page, 'Fat (g)')).toHaveValue('')
  await expect(field(page, 'Salt (g)')).toHaveValue('<0.01')
})

test('saving from the top returns to a bad source link near the end', async ({ page }) => {
  await savedLabel(page)
  const link = field(page, 'Source URL (HTTPS)')
  await link.fill('http://example.org')
  await field(page, 'Name').focus()
  await button(page, 'Save details').click()
  await expect(link).toBeFocused()
  await expectUncovered(link)
  await expectUncovered(page.getByText(/Enter a valid HTTPS link/))
  await expect(link).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByText(/Enter a valid HTTPS link/)).toBeVisible()
  await link.fill('https://example.org')
  await button(page, 'Save details').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('optional validation is visible above the action bar while typing', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await savedLabel(page)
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
