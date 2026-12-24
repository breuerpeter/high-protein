import { comparison, enterPack } from './labels'
import { test, expect, type Page } from '@playwright/test'
import { expectUncovered, positions } from './navigation'

const action = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const price = (page: Page) => page.getByLabel('Offer price', { exact: true })
async function saveSample(page: Page) {
  await page.goto('/')
  await enterPack(page)
  await page.getByLabel('Offer price', { exact: true }).fill('1.10')
  await action(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
}

async function savePair(page: Page) {
  await saveSample(page)
  await skyr(page)
  await action(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await action(page, 'My Products').click()
  await page.locator('.product-row .item').filter({ hasText: 'Arla Skyr Natur' }).click()
  await expect(price(page)).toHaveValue('1.10')
}

test('saving keeps the comparison live and edit never takes over a trial price', async ({ page }) => {
  await savePair(page)
  await page.getByRole('button', { name: /Compare against ja! Skyr Natur/ }).click()
  await expect(page.getByRole('button', { name: /Done|Confirm saved price/ })).toHaveCount(0)
  await expect(page.locator('.dial button')).toHaveCount(1)
  await expect(page.locator('.dial button')).toHaveAccessibleName('Settings')
  await price(page).fill('0.78')
  await action(page, 'Edit label').click()
  const editor = page.getByRole('dialog', { name: 'Edit label' })
  await expect(editor.getByLabel('Offer price')).toHaveCount(0)
  await editor.getByLabel('Name', { exact: true }).fill('My skyr')
  await action(page, 'Save details').click()
  await expect(price(page)).toHaveValue('0.78')
  await expect(page.locator('.price-caption')).toContainText('From €1.10')
  await action(page, 'Reset price').click()
  await expect(price(page)).toHaveValue('1.10')
  await expect(page.getByRole('heading', { name: 'My skyr' })).toBeVisible()
  await price(page).fill('1.42')
  const update = page.getByRole('button', { name: /Update saved price/ })
  const prompts: string[] = []
  page.on('dialog', (dialog) => {
    prompts.push(dialog.message())
    return dialog.dismiss()
  })
  await update.click()
  expect(prompts).toEqual([])
  await expect(page.locator('.save-feedback')).toContainText('€1.10 → €1.42')
  await expect(page.locator('.slab')).toContainText('ja! Skyr Natur')
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await expect(price(page)).toBeEditable()
  await price(page).fill('0.78')
  await action(page, 'Make preferred').click()
  await expect(action(page, 'Unset preferred')).toBeVisible()
  await expect(price(page)).toHaveValue('0.78')
  await page.reload()
  await expect(price(page)).toHaveValue('1.42')
})

test('fixed dial layout keeps controls and verdict still across same, cheaper, dearer and incomplete input', async ({
  page,
}) => {
  await savePair(page)
  await page.getByRole('button', { name: /Compare against ja! Skyr Natur/ }).click()
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [320, 680],
    [390, 844],
    [900, 810],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    await price(page).focus()
    const baseline = await positions(page, 'outer')
    const priced = await positions(page)
    for (const [value, text] of [
      ['0.78', '€0.21 cheaper'],
      ['1.10', '€0.05 cheaper'],
      ['1.19', 'Same cost'],
      ['1.22', 'Same cost'],
      ['1.42', '€0.11 more'],
      ['', 'Pay up to €1.20'],
      ['1.', 'Pay up to €1.20'],
    ]) {
      await price(page).fill(value)
      await expect(page.locator('.verdict')).toHaveText(text)
      expect(await positions(page, 'outer'), width + ' ' + value).toEqual(baseline)
      if (!text.startsWith('Pay up to')) {
        expect(await positions(page), width + ' priced ' + value).toEqual(priced)
      }
      if (value === '0.78') {
        const digits = (await price(page).boundingBox())!
        const save = (await page.getByRole('button', { name: /Update saved price/ }).boundingBox())!
        const reset = (await action(page, 'Reset price').boundingBox())!
        const dial = (await page.locator('.dial').boundingBox())!
        for (const rect of [save, reset]) {
          expect(rect.width).toBeGreaterThanOrEqual(44)
          expect(rect.height).toBeGreaterThanOrEqual(44)
          expect(rect.x).toBeGreaterThanOrEqual(digits.x + digits.width - 1)
          expect(rect.x + rect.width).toBeLessThanOrEqual(dial.x + dial.width)
          expect(rect.x - (digits.x + digits.width)).toBeLessThanOrEqual(10)
        }
        expect(reset.y + reset.height).toBeLessThanOrEqual(save.y)
        expect(reset.x).toBe(save.x)
      }
    }
    await price(page).fill('1.10')
  }
})

test('the upper undo and lower check follow the price in keyboard order', async ({ page }) => {
  await saveSample(page)
  await price(page).fill('0.78')
  const reset = action(page, 'Reset price')
  const save = page.getByRole('button', {
    name: /Update saved price.*€1.10.*€0.78/,
  })
  await page.keyboard.press('Tab')
  await expect(reset).toBeFocused()
  await expect(reset).toHaveAccessibleDescription(/€1.10/)
  await expect(reset.locator('svg')).toBeVisible()
  await expect(reset).toHaveText('')
  await page.keyboard.press('Tab')
  await expect(save).toBeFocused()
  await expect(save.locator('svg.lucide-check')).toBeVisible()
  await expect(save).toHaveText('')
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Enter')
  await expect(price(page)).toHaveValue('1.10')
  await expect(reset).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Update saved price/ })).toHaveCount(0)
})

test('one click after typing a whole price saves or resets before formatting can move the action', async ({
  page,
}) => {
  await page.goto('/')
  await enterPack(page)
  await price(page).fill('2')
  await action(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await price(page).fill('3')
  await action(page, 'Reset price').click()
  await expect(price(page)).toHaveValue('2.00')
  await price(page).fill('4')
  await page.getByRole('button', { name: /Update saved price/ }).click()
  await expect(price(page)).toHaveValue('4.00')
  await expect(page.locator('.price-caption')).toHaveText('Saved')
})

test('the arrow and cost ranks track ties while pack break-even stays fixed across portions', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await comparison(page)
  const glyph = page.locator('.verdict svg')
  const ink = () => glyph.evaluate((el) => getComputedStyle(el).color)
  await expect(page.locator('.win')).toContainText('€1.20')
  await price(page).fill('0.80')
  const cheap = await ink()
  await price(page).fill('1.10')
  expect(await ink()).not.toBe(cheap)
  const lastShade = await ink()
  for (const offer of ['1.19', '1.20', '1.21', '1.22']) {
    await price(page).fill(offer)
    await expect(page.locator('.verdict')).toHaveText('Same cost')
    await expect(page.locator('.slab')).toContainText('10 fewer kcal')
    await expect(page.locator('.scope').first()).toContainText('1 of 3')
    expect(await ink()).toBe(lastShade)
  }
  await price(page).fill('1.23')
  await expect(page.locator('.verdict')).toHaveText('€0.01 more')
  await expect(page.locator('.scope').first()).toContainText('2 of 3')
  const more = await ink()
  await price(page).fill('1.80')
  expect(await ink()).not.toBe(more)
  await page.getByLabel('Protein target').selectOption('50')
  await expect(page.getByLabel('Protein target')).toHaveValue('50')
  await expect(page.locator('.win')).toContainText('€1.20')
  await page.locator('.win').click()
  await expect(price(page)).toHaveValue('1.80')
  await price(page).fill('1.19')
  await expect(page.locator('.verdict')).toHaveText('€0.01 cheaper')
})

test('editing this item through My Products retains its trial', async ({ page }) => {
  await saveSample(page)
  await price(page).fill('0.78')
  await action(page, 'My Products').click()
  await page.locator('.product-row .item').first().click()
  await expect(price(page)).toHaveValue('0.78')
  await action(page, 'Edit label').click()
  await page.getByLabel('DIAAS', { exact: true }).fill('123')
  await action(page, 'Save details').click()
  await expect(price(page)).toHaveValue('0.78')
  await action(page, 'Reset price').click()
  await expect(price(page)).toHaveValue('1.10')
})

async function skyr(page: Page) {
  await enterPack(page, 'ja! Skyr Natur')
  await price(page).fill('1.29')
}
test('cancelled category change preserves a selected comparison', async ({ page }) => {
  await saveSample(page)
  await skyr(page)
  await action(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await expect(page.getByRole('button', { name: /Comparing with Arla Skyr Natur/ })).toBeDisabled()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.slab')).toContainText('Arla Skyr Natur')
  await action(page, 'Edit label').click()
  await page.getByLabel('Category', { exact: true }).selectOption('1')
  await action(page, 'Close').click()
  await expect(page.locator('.slab')).toContainText('Arla Skyr Natur')
})

test('starring a saved product leaves a price trial intact', async ({ page }) => {
  await saveSample(page)
  await skyr(page)
  await action(page, 'Stop comparing').click()
  await action(page, 'My Products').click()
  await action(page, 'Make preferred Arla Skyr Natur').click()
  await action(page, 'Close').click()
  await expect(price(page)).toHaveValue('1.29')
  await expect(page.locator('.slab')).toHaveCount(0)
  await page.getByRole('button', { name: /Compare against Arla Skyr Natur/ }).click()
  await expect(page.locator('.slab')).toContainText('Arla Skyr Natur')
})

test('a break-even marker between major ticks stays visible', async ({ page }) => {
  await comparison(page)
  await page.getByRole('button', { name: /Compare against ja! Speisequark/ }).click()
  await expect(page.locator('.win')).toContainText('€0.99')
  const marker = page.locator('.ruler-ticks .goal:not(.major)')
  await expect(marker).toHaveCount(1)
  const tick = (await marker.boundingBox())!
  expect(tick.width).toBeGreaterThanOrEqual(3)
  expect(tick.height).toBeGreaterThanOrEqual(22)
})

test('copying a size drops the identity and keeps per-100 g corrections', async ({ page }) => {
  await saveSample(page)
  await action(page, 'Edit label').click()
  await page.getByLabel('DIAAS', { exact: true }).fill('123')
  await page.getByLabel('Barcode', { exact: true }).fill('96385074')
  await action(page, 'Save details').click()
  await action(page, 'Add product').click()
  await action(page, 'Scan barcode').click()
  await action(page, 'Copy for another size').click()
  const weight = page.getByLabel('Usable grams')
  await expect(weight).toBeFocused()
  await expect(weight).toHaveValue('')
  await expect(weight).toHaveAttribute('placeholder', /450/)
  await expect(price(page)).toHaveValue('')
  await price(page).fill('2.20')
  await expect(action(page, 'Save product')).toBeDisabled()
  await weight.fill('450')
  await expect(action(page, 'Save product')).toBeDisabled()
  await page.getByLabel('Barcode', { exact: true }).fill('96385074')
  await action(page, 'New variant without the old barcode').click()
  await expect(weight).toHaveValue('')
  await weight.fill('450')
  await price(page).fill('2.20')
  await expect(action(page, 'Save product')).toBeDisabled()
  await weight.fill('900')
  await expect(action(page, 'Save product')).toBeEnabled()
  await expect(page.getByLabel('DIAAS', { exact: true })).toHaveValue('123')
  await action(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await action(page, 'My Products').click()
  await expect(page.locator('.product-row')).toHaveCount(2)
  await expect(page.locator('.product-row').filter({ hasText: '450 g' })).toContainText('€1.10')
  await expect(page.locator('.product-row').filter({ hasText: '900 g' })).toContainText('€2.20')
})

test('deleting the active item never turns it into a new unsaved product', async ({ page }) => {
  await saveSample(page)
  await price(page).fill('0.78')
  await action(page, 'My Products').click()
  await page.locator('.product-row .item').click()
  await expect(price(page)).toHaveValue('0.78')
  await action(page, 'Edit label').click()
  page.once('dialog', (d) => d.accept())
  await action(page, 'Delete product').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await action(page, 'My Products').click()
  await expect(page.getByText('No products yet')).toBeVisible()
  await action(page, 'Close').click()
  await expect(page.locator('.price-caption')).toHaveText('Example · Tap Add to start')
  await expect(action(page, 'Save product')).toHaveCount(0)
})

test('delete from Edit targets the saved product and keeps an edited label on dismissal', async ({
  page,
}) => {
  await saveSample(page)
  await price(page).fill('0.78')
  await action(page, 'My Products').click()
  await expect(page.getByText('Discard offer')).toHaveCount(0)
  await action(page, 'Close').click()
  await action(page, 'Edit label').click()
  const editor = page.getByRole('dialog', { name: 'Edit label' })
  await expect(editor.getByRole('button', { name: 'Cancel' })).toHaveCount(0)
  const name = editor.getByLabel('Name', { exact: true })
  await name.fill('Unsaved rename')
  const remove = action(page, 'Delete product')
  const save = action(page, 'Save details')
  await remove.scrollIntoViewIfNeeded()
  const right = (await remove.boundingBox())!
  const left = (await save.boundingBox())!
  expect(right.width).toBeGreaterThanOrEqual(44)
  expect(right.height).toBeGreaterThanOrEqual(44)
  expect(right.x).toBeGreaterThanOrEqual(left.x + left.width)
  expect(Math.abs(right.y - left.y)).toBeLessThan(4)
  page.once('dialog', (dialog) => {
    expect(dialog.message()).toContain('Delete Arla Skyr Natur')
    return dialog.dismiss()
  })
  await remove.click()
  await expect(name).toHaveValue('Unsaved rename')
  await action(page, 'Close').click()
  await expect(price(page)).toHaveValue('0.78')
  await expect(page.getByRole('heading', { name: 'Arla Skyr Natur' })).toBeVisible()
  await action(page, 'Edit label').click()
  page.once('dialog', (d) => d.accept())
  await remove.click()
  await expect(editor).toHaveCount(0)
  await expect(page.locator('.price-caption')).toHaveText('Example · Tap Add to start')
  await page.reload()
  await action(page, 'My Products').click()
  await expect(page.getByText('No products yet')).toBeVisible()
})

test('declining a switch in Add keeps the unsaved offer and selected peer', async ({ page }) => {
  await saveSample(page)
  await skyr(page)
  await action(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await price(page).fill('1.28')
  await expect(page.getByRole('button', { name: /Comparing with Arla Skyr Natur/ })).toBeDisabled()
  await action(page, 'Add product').click()
  await expect(action(page, 'Add comparison')).toHaveCount(0)
  await action(page, 'Enter manually').click()
  const prompts: string[] = []
  page.once('dialog', (d) => {
    prompts.push(d.message())
    return d.dismiss()
  })
  await action(page, 'Full label').click()
  expect(prompts).toEqual(['Discard the edited offer to start another?'])
  await expect(page.getByLabel('Name', { exact: true })).toHaveCount(0)
  await action(page, 'Close').click()
  await expect(page.locator('.slab')).toContainText('Arla Skyr Natur')
  await expect(price(page)).toHaveValue('1.28')
  await expect(action(page, 'Reset price')).toBeVisible()
})

test('a fresh tie starts cobalt and remembers a direction only within this comparison', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await savePair(page)
  await price(page).fill('1.20')
  await page.getByRole('button', { name: /Update saved price/ }).click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await page.getByRole('button', { name: /Compare against ja! Skyr Natur/ }).click()
  const dial = page.locator('.dial')
  const color = () => dial.evaluate((el) => getComputedStyle(el).backgroundImage)
  const cobalt = await color()
  expect(cobalt).toContain('rgb(21, 60, 233)')
  await price(page).fill('1.19')
  await expect(page.locator('.verdict')).toHaveText('Same cost')
  expect(await color()).toBe(cobalt)
  await price(page).fill('0.78')
  const teal = await color()
  expect(teal).not.toBe(cobalt)
  await action(page, 'Reset price').click()
  expect(await color()).toBe(teal)
  await action(page, 'Settings').click()
  await action(page, 'Close').click()
  expect(await color()).toBe(teal)
  await price(page).fill('1.42')
  const raspberry = await color()
  expect(raspberry).not.toBe(teal)
  expect(raspberry).not.toBe(cobalt)
  await price(page).fill('1.20')
  await expect(page.locator('.verdict')).toHaveText('Same cost')
  expect(await color()).toBe(raspberry)
  await action(page, 'Stop comparing').click()
  expect(await color()).toBe(cobalt)
  await page.getByRole('button', { name: /Compare against ja! Skyr Natur/ }).click()
  await expect(page.locator('.verdict')).toHaveText('Same cost')
  expect(await color()).toBe(cobalt)
  await page.reload()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  expect(await color()).toBe(cobalt)
})

test('Add never offers to copy an unrelated saved pack while trying another product', async ({ page }) => {
  await saveSample(page)
  await skyr(page)
  await action(page, 'Add product').click()
  await action(page, 'Scan barcode').click()
  await expect(action(page, 'Add comparison')).toHaveCount(0)
  await expect(action(page, 'Copy for another size')).toHaveCount(0)
  await action(page, 'Close').click()
  await expect(price(page)).toHaveValue('1.29')
})

test('returning to the saved amount lets shoppers switch products without discarding changes', async ({
  page,
}) => {
  await saveSample(page)
  const messages: string[] = []
  page.on('dialog', async (dialog) => {
    messages.push(dialog.message())
    await dialog.dismiss()
  })
  await price(page).fill('1.42')
  await price(page).fill('1,1')
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await skyr(page)
  expect(messages).toEqual([])
  await expect(page.getByRole('heading', { name: 'ja! Skyr Natur' })).toBeVisible()
  await action(page, 'Save product').click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await price(page).fill('1.28')
  await action(page, 'My Products').click()
  await page.locator('.product-row .item').first().click()
  expect(messages).toEqual(['Discard the edited offer to start another?'])
  await action(page, 'Close').click()
  await expect(price(page)).toHaveValue('1.28')
})

test.describe('touch price entry', () => {
  test.use({ hasTouch: true, isMobile: true })

  test.beforeEach(async ({ page }) => {
    // Even a brief focus followed by blur can raise the software keyboard.
    await page.addInitScript(() => {
      document.addEventListener('focusin', (event) => {
        if (event.target instanceof HTMLInputElement && event.target.id === 'offer-price') {
          document.body.dataset.priceFocused = 'yes'
        }
      })
    })
  })

  async function expectClosed(page: Page) {
    await expect(price(page)).toBeVisible()
    await expect(price(page)).not.toBeFocused()
    expect(await page.locator('body').getAttribute('data-price-focused')).toBeNull()
  }

  test('opening a saved product and using the ruler leave the keypad closed until a tap', async ({
    page,
  }) => {
    await saveSample(page)
    await page.evaluate(() => delete document.body.dataset.priceFocused)
    await enterPack(page, 'ja! Skyr Natur')
    await expect(page.locator('.dial h1')).toHaveText('ja! Skyr Natur')
    await action(page, 'My Products').tap()
    await page.locator('.product-row .item').filter({ hasText: 'Arla Skyr Natur' }).tap()
    await expect(price(page)).toHaveValue('1.10')
    await expectClosed(page)
    await page.locator('.price-ruler').tap({ position: { x: 90, y: 30 } })
    await action(page, 'Reset price').tap()
    await expect(price(page)).toHaveValue('1.10')
    await action(page, 'Edit label').tap()
    await action(page, 'Close').tap()
    await expectClosed(page)
    await price(page).tap()
    await expect(price(page)).toBeFocused()
    await page.keyboard.type('0.78')
    await expect(price(page)).toHaveValue('0.78')
    await price(page).tap({ position: { x: 8, y: 30 } })
    const caret = await price(page).evaluate((el: HTMLInputElement) => [el.selectionStart, el.selectionEnd])
    expect(caret[0]).toBe(caret[1])
    await action(page, 'My Products').tap()
    await page.locator('.product-row .item').filter({ hasText: 'Arla Skyr Natur' }).tap()
    await expect(price(page)).toHaveValue('0.78')
    await expect(price(page)).not.toBeFocused()
  })

  test('selecting and dismissing a comparison keep the keypad closed until the price is tapped', async ({
    page,
  }) => {
    await savePair(page)
    await page.evaluate(() => delete document.body.dataset.priceFocused)
    const peer = page.getByRole('button', { name: /Compare against ja! Skyr Natur/ })
    await expectUncovered(peer)
    await peer.tap()
    await expectUncovered(price(page))
    await expectClosed(page)
    await expect(page.locator('.slab')).toContainText('ja! Skyr Natur')
    await action(page, 'Stop comparing').tap()
    await expectClosed(page)
    await expect(peer).toBeVisible()
    await price(page).tap()
    await expect(price(page)).toBeFocused()
    await price(page).fill('1.29')
    await peer.tap()
    await expect(price(page)).toHaveValue('1.29')
    await expect(price(page)).not.toBeFocused()
  })
})
