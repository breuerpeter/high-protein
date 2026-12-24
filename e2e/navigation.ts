import { expect, type Locator, type Page } from '@playwright/test'

export async function openSearch(page: Page) {
  await page.getByRole('button', { name: 'Add product', exact: true }).click()
  const add = page.getByRole('dialog', { name: 'Add product', exact: true })
  await add.getByRole('button', { name: 'Search products', exact: true }).click()
  await expect(add.getByRole('searchbox')).toBeVisible()
}

export async function discard(page: Page) {
  await page.getByRole('button', { name: 'Edit label', exact: true }).click()
  await page.getByRole('button', { name: 'Discard offer', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

// An element can intersect the viewport while a sticky header or footer still covers it.
export async function expectUncovered(control: Locator) {
  await expect(control).toBeVisible()
  await expect
    .poll(
      () =>
        control.evaluate((el) => {
          const { left, width, top, bottom } = el.getBoundingClientRect()
          return [top + 2, bottom - 2].every((y) =>
            el.contains(document.elementFromPoint(left + width / 2, y)),
          )
        }),
      { message: 'Check the exposed top and bottom edges of ' + control },
    )
    .toBe(true)
}
