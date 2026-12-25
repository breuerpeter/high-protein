import { comparison, enterPack } from './labels'
import { test, expect, type Locator, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const select = (page: Page, name: string) => page.getByRole('combobox', { name, exact: true })

async function checkSurface(row: Locator, start: Locator, end: Locator) {
  const box = (await row.boundingBox())!
  const left = (await start.boundingBox())!
  const right = (await end.boundingBox())!
  expect(left.x - box.x).toBeGreaterThanOrEqual(10)
  expect(box.x + box.width - right.x - right.width).toBeGreaterThanOrEqual(10)
  const radii = await row.evaluate((el) => {
    const s = getComputedStyle(el)
    return [
      s.borderTopLeftRadius,
      s.borderTopRightRadius,
      s.borderBottomLeftRadius,
      s.borderBottomRightRadius,
    ]
  })
  expect(new Set(radii).size).toBe(1)
  expect(parseFloat(radii[0])).toBeGreaterThan(0)
}

test('product highlights inset the label and star on every row without moving content', async ({ page }) => {
  await page.goto('/')
  for (const name of ['Arla Skyr Natur', 'ja! Skyr Natur']) {
    await enterPack(page, name)
    await page.getByLabel('Offer price', { exact: true }).fill('1.10')
    await button(page, 'Save product').click()
    await expect(page.locator('.price-caption')).toHaveText('Saved')
  }
  await button(page, 'My Products').click()
  const rows = page.locator('.product-row')
  await expect(rows).toHaveCount(2)
  for (const row of await rows.all()) {
    const main = row.locator('.item')
    await main.hover()
    await expect(row).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await checkSurface(row, main.locator('.grow'), row.locator('svg'))
    const text = await main.boundingBox()
    await row.locator('svg').hover()
    expect(await main.boundingBox()).toEqual(text)
    await expect(main).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  }
})

test('pinned names and amounts align with the choices and VS replaces the left rank slot', async ({
  page,
}) => {
  await comparison(page)
  const rows = page.locator('.rank-list .ranked')
  await expect(rows).toHaveCount(2)
  const pair = page.locator('.rank-pair')
  const active = pair.locator('.rank-current')
  const reference = pair.locator('.rank-reference')
  await expect(pair).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await checkSurface(pair, reference.locator('.versus'), reference.locator('.amount'))
  const positions = []
  for (const row of await rows.all()) {
    const name = row.locator('.grow')
    const amount = row.locator('.amount')
    const icon = row.locator(':scope > svg')
    await row.hover()
    await expect(row).toHaveCSS('opacity', '1')
    await checkSurface(row, name, icon)
    const box = (await amount.boundingBox())!
    const iconX = (await icon.boundingBox())!.x
    expect(iconX).toBeGreaterThan(box.x + box.width)
    positions.push([(await name.boundingBox())!.x, box.x + box.width, iconX])
  }
  for (const pos of positions) expect(pos).toEqual(positions[0])
  const price = page.getByLabel('Offer price', { exact: true })
  for (const value of ['1.23', '', '0.99']) {
    await price.fill(value)
    for (const row of [active, reference]) {
      const name = (await row.locator('.grow').boundingBox())!
      const metric = (await row.locator('.amount').boundingBox())!
      expect(name.x).toBeCloseTo(positions[0][0], 0)
      expect(metric.x + metric.width).toBeCloseTo(positions[0][1], 0)
    }
  }
  for (const [width, height] of [
    [320, 640],
    [390, 844],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    await page.locator('.rank-list').evaluate((list) => {
      list.scrollTop = 0
    })
    const offer = (await active.boundingBox())!
    const peer = (await reference.boundingBox())!
    const vs = (await reference.locator('.versus').boundingBox())!
    const rank = (await reference.locator('.reference-rank').boundingBox())!
    const name = (await reference.locator('.peer-name').boundingBox())!
    const first = (await rows.first().boundingBox())!
    expect(peer.y).toBeGreaterThanOrEqual(offer.y + offer.height - 1)
    expect(peer.y + peer.height).toBeLessThanOrEqual(first.y + 1)
    expect(vs.x + vs.width).toBeLessThanOrEqual(name.x)
    expect(vs.y + vs.height / 2).toBeGreaterThanOrEqual(name.y)
    expect(vs.y + vs.height / 2).toBeLessThanOrEqual(name.y + name.height)
    expect(rank.y).toBeGreaterThanOrEqual(vs.y + vs.height - 1)
    expect(rank.x + rank.width).toBeLessThanOrEqual(name.x)
    for (const element of [pair, reference.locator('.versus'), reference.locator('.reference-rank')]) {
      expect(
        await element.evaluate(
          (el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight,
        ),
      ).toBe(true)
    }
  }
})

test('boxed selects reserve space for an inset arrow, including narrow weight fields', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.goto('/')
  async function check(name: string) {
    const field = select(page, name)
    await expect(field.locator('..').locator('svg')).toBeVisible()
    // Sample both boxes in the same frame while the sheet slides into view.
    const { inset, offset, padding } = await field.evaluate((el) => {
      const field = el.getBoundingClientRect()
      const icon = el.parentElement!.querySelector('svg')!.getBoundingClientRect()
      return {
        inset: field.right - icon.right,
        offset: icon.y + icon.height / 2 - field.y - field.height / 2,
        padding: parseFloat(getComputedStyle(el).paddingRight),
      }
    })
    expect(inset).toBeGreaterThanOrEqual(10)
    expect(offset).toBeCloseTo(0, 0)
    expect(padding).toBeGreaterThanOrEqual(32)
  }
  await button(page, 'Settings').click()
  await check('Currency')
  await button(page, 'Close').click()
  await enterPack(page)
  await button(page, 'Edit label').click()
  await check('Category')
  await check('Weight basis')
  for (const [name, label] of [
    ['Weight basis', 'variable weight'],
    ['Category', 'Textured soy protein'],
  ]) {
    const control = select(page, name)
    await control.selectOption({ label })
    const fits = await control.evaluate((field: HTMLSelectElement) => {
      const styles = getComputedStyle(field)
      const context = document.createElement('canvas').getContext('2d')!
      context.font = [styles.fontWeight, styles.fontSize, styles.fontFamily].join(' ')
      const available = field.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight)
      return context.measureText(field.selectedOptions[0].label).width <= available
    })
    expect(fits, label + ' should fit beside the chevron').toBe(true)
  }
})

test('desktop option lists have insets, keyboard selection and Escape dismissal', async ({ page }) => {
  await page.goto('/')
  test.skip(
    !(await page.evaluate(
      () =>
        CSS.supports('appearance', 'base-select') &&
        CSS.supports('selector(::picker(select))') &&
        matchMedia('(hover: hover) and (pointer: fine)').matches,
    )),
  )
  const target = select(page, 'Protein target')
  await target.click()
  const option = target.locator('option').last()
  await expect(option).toBeVisible()
  const [left, right] = await option.evaluate((el) => {
    const s = getComputedStyle(el)
    return [parseFloat(s.paddingLeft), parseFloat(s.paddingRight)]
  })
  expect(Math.min(left, right)).toBeGreaterThanOrEqual(10)
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(target).toHaveValue('30')
  await expect(target).toBeFocused()
  await button(page, 'Settings').click()
  const currency = select(page, 'Currency')
  await currency.click()
  await expect(currency.locator('option').first()).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(currency).toBeVisible()
  await expect(currency).toHaveValue('EUR')
  await button(page, 'Close').click()
  await page.setViewportSize({ width: 950, height: 890 })
  await enterPack(page)
  await button(page, 'Edit label').click()
  for (const name of ['Category', 'Weight basis']) {
    const field = select(page, name)
    const before = await field.inputValue()
    await field.click()
    await expect(field.locator('option:checked')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(field).toBeVisible()
    await expect(field).toHaveValue(before)
  }
})
