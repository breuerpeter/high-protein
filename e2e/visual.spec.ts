import { openSearch } from './navigation'
import { test, expect, type Page } from '@playwright/test'
import { join } from 'node:path'

const sizes = [
  [320, 740],
  [390, 844],
  [430, 932],
  [768, 1024],
  [1440, 1050],
]
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
for (const colorScheme of ['light', 'dark'] as const) {
  test('inspect all widths in ' + colorScheme, async ({ page, context }, info) => {
    test.setTimeout(110000)
    await page.emulateMedia({ colorScheme })
    await page.goto('/')
    await expect(page.getByTitle('Ready offline', { exact: true })).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    async function review(name: string, selector?: string) {
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height })
        await page.evaluate((sel) => {
          window.scrollTo(0, 0)
          if (sel) document.querySelector(sel)?.scrollIntoView({ block: 'center' })
        }, selector)
        const overflow = await page.evaluate(() => document.body.scrollWidth - innerWidth)
        expect.soft(overflow, name + ' ' + width).toBeLessThanOrEqual(0)
        if (name === 'comparison' && width === 390) {
          const box = await page.getByText('2 of 4').boundingBox()
          expect(box!.y + box!.height).toBeLessThan(height - 66)
        }
        await page.screenshot({
          animations: 'disabled',
          path: join(
            process.env.SCREENSHOTS ?? info.outputDir,
            [colorScheme, width, name].join('-') + '.png',
          ),
        })
      }
    }
    await review('launch')
    const price = page.getByLabel('Offer price', { exact: true })
    for (const [name, value, action] of [
      ['ja! Skyr Natur', '1.29', 'Make preferred'],
      ['Arla Der Cremige', '1.99', 'Save product'],
      ['Speisequark', '1.19', 'Save product'],
    ]) {
      await openSearch(page)
      await page.getByRole('searchbox').fill(name)
      await page.locator('.product-row .item').filter({ hasText: name }).first().click()
      await price.fill(value)
      await button(page, action).click()
      await expect(page.locator('.price-caption')).toHaveText('Saved')
    }
    await openSearch(page)
    const name = 'Arla Skyr Natur'
    await page.getByRole('searchbox').fill(name)
    await page.locator('.product-row .item').filter({ hasText: name }).first().click()
    await review('entry')
    await price.fill('1.99')
    await review('edit')
    await price.fill('1.10')
    await price.blur()
    await review('inline-rankings')
    await page.getByRole('button', { name: /Compare against ja! Skyr Natur/ }).click()
    await review('comparison')
    await page.locator('.answer').click()
    await review('details')
    await button(page, 'Close').click()
    await page.getByRole('button', { name: /Compare against ja! Speisequark/ }).click()
    await review('switched-comparison')
    await button(page, 'My Products').click()
    await review('collection')
    await button(page, 'Close').click()
    await button(page, 'Settings').click()
    await review('settings')
    await button(page, 'Close').click()
    await button(page, 'Save product').click()
    await expect(page.locator('.price-caption')).toHaveText('Saved')
    await expect(page.locator('.save-feedback')).toHaveCount(0)
    await price.fill('0.78')
    await price.blur()
    await review('trial')
    await context.setOffline(true)
    await page.reload()
    await expect(page.getByTitle('Ready offline')).toBeVisible()
    await review('offline')
  })
}
