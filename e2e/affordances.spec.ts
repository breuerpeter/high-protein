import { enterPack } from './labels'
import { expect, test, type Page } from '@playwright/test'
import { expectUncovered, openSearch } from './navigation'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('tabbing in both directions keeps the focused field between the sticky controls', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await enterPack(page)
  await button(page, 'Edit label').click()
  const labels = [
    'Energy (kcal)',
    'Fat (g)',
    'Saturated fat (g)',
    'Carbohydrate (g)',
    'Sugars (g)',
    'Fiber (g)',
    'Salt (g)',
    'DIAAS',
    'DIAAS confidence (%)',
    'Leucine (mg/g protein)',
    'Leucine confidence (%)',
    'Barcode',
    'Brand',
    'Retailer',
    'Source URL (HTTPS)',
    'Notes',
  ]
  const field = (name: string) => page.getByLabel(name, { exact: true })
  await field(labels[0]).focus()
  for (const [key, order] of [
    ['Tab', labels],
    ['Shift+Tab', [...labels].reverse()],
  ] as const) {
    for (const name of order.slice(1)) {
      await page.keyboard.press(key)
      await expect(field(name)).toBeFocused()
      await expectUncovered(field(name))
      await expectUncovered(field(name).locator('..').locator('span'))
    }
  }
})

test('an invalid protein value stays highlighted after focus leaves it', async ({ page }) => {
  await enterPack(page)
  await button(page, 'Edit label').click()
  const protein = page.getByLabel('Protein (g)', { exact: true })
  const border = () => protein.evaluate((el) => getComputedStyle(el).borderTopColor)
  const normal = await border()
  await protein.fill('120')
  await protein.press('Tab')
  await expect(protein).not.toBeFocused()
  await expect(protein).toHaveAttribute('aria-invalid', 'true')
  expect(await border()).not.toBe(normal)
})

test('Restore backup has readable label contrast in both themes', async ({ page }) => {
  await button(page, 'Settings').click()
  const download = page.waitForEvent('download')
  await button(page, 'Export backup').click()
  await page.getByLabel('Choose backup').setInputFiles(await (await download).path())
  const restore = button(page, 'Restore backup')
  await expect(restore).toBeEnabled()
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    const ratio = await restore.evaluate((el) => {
      function luminance(rgb: string) {
        const [r, g, b] = rgb
          .match(/\d+/g)!
          .map(Number)
          .map((channel) => {
            const c = channel / 255
            return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
          })
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
      }
      const { color, backgroundColor } = getComputedStyle(el)
      const fg = luminance(color)
      const bg = luminance(backgroundColor)
      return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05)
    })
    expect.soft(ratio, colorScheme).toBeGreaterThanOrEqual(4.5)
    await page.getByLabel('Choose backup').focus()
    await page.keyboard.press('Tab')
    await expect(restore).toBeFocused()
    const visibleRing = await restore.evaluate(async (el) => {
      await Promise.all(el.getAnimations().map((animation) => animation.finished))
      const { outlineColor, outlineWidth, backgroundColor, outlineOffset } = getComputedStyle(el)
      return (
        outlineColor !== 'rgba(0, 0, 0, 0)' &&
        parseFloat(outlineWidth) >= 2 &&
        (parseFloat(outlineOffset) >= 0 || outlineColor !== backgroundColor)
      )
    })
    expect.soft(visibleRing, 'Keyboard focus must stand out from the button').toBe(true)
  }
})

test('the clear search focus ring stops before the submit button', async ({ page }) => {
  await openSearch(page)
  await page.getByRole('searchbox').fill('Skyr')
  await page.keyboard.press('Tab')
  const clear = button(page, 'Clear search')
  await expect(clear).toBeFocused()
  const ring = await clear.evaluate((el) => {
    const { outlineWidth, outlineOffset } = getComputedStyle(el)
    const width = parseFloat(outlineWidth)
    return { width, right: el.getBoundingClientRect().right + width + parseFloat(outlineOffset) }
  })
  const submit = await button(page, 'Search Open Food Facts').boundingBox()
  expect(ring.width).toBeGreaterThan(0)
  expect(ring.right).toBeLessThanOrEqual(submit!.x)
})

test('Settings keeps the heading close to its explanation and backup buttons equally wide', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await button(page, 'Settings').click()
  await page.evaluate(() => document.fonts.ready)
  const heading = page.getByRole('heading', { name: 'Balanced ranking' })
  const help = page.getByText(/^Higher weights/)
  const quality = page.getByRole('slider', { name: 'Quality' })
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 740 })
    const title = (await heading.boundingBox())!
    const gap = (await help.boundingBox())!.y - title.y - title.height
    expect(gap).toBeGreaterThanOrEqual(4)
    expect(gap).toBeLessThanOrEqual(10)
    const slider = (await quality.boundingBox())!
    expect(slider.height).toBeGreaterThanOrEqual(44)
    const backup = (await button(page, 'Export backup').boundingBox())!
    const choose = (await page.getByText('Choose backup', { exact: true }).boundingBox())!
    expect(Math.abs(backup.width - choose.width)).toBeLessThan(1)
    expect(backup.y === choose.y).toBe(width === 390)
    await quality.fill('50')
    await expect(button(page, 'Reset weights')).toBeVisible()
    expect(await quality.boundingBox()).toEqual(slider)
    await button(page, 'Reset weights').click()
  }
})

test('the comparison table separates values and leaves space above its note', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.locator('.answer').click()
  const table = page.getByRole('table')
  await expect(table).toBeVisible()
  const cell = table.getByRole('cell').first()
  expect(
    await cell.evaluate((el) => parseFloat(getComputedStyle(el).paddingInlineStart)),
  ).toBeGreaterThanOrEqual(8)
  const bottom = (await table.boundingBox())!
  const note = (await page.getByText(/^Higher Balanced/).boundingBox())!
  expect(note.y - bottom.y - bottom.height).toBeGreaterThanOrEqual(8)
})
