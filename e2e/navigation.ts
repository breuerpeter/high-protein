import { expect, type Locator, type Page } from '@playwright/test'

export const addProduct = (page: Page) => page.getByRole('button', { name: /^Add (first )?product$/ })

export async function expectEmptyFooter(page: Page) {
  const actions = page.getByRole('navigation').getByRole('button')
  await expect(actions).toHaveCount(1)
  await expect(actions).toHaveAccessibleName('Add first product')
  await expect(actions).toHaveText('Add first product')
}

export async function expectSoloFooter(page: Page) {
  const actions = page.getByRole('navigation').getByRole('button')
  await expect(actions).toHaveText(['Edit', 'Add'])
  await expect(actions.first()).toHaveAccessibleName('Edit label')
  await expect(actions.last()).toHaveAccessibleName('Add product')
}

// A reload within 24 hours continues the same shopping trip.
export async function startNextTrip(page: Page) {
  await page.clock.setFixedTime(new Date(Date.now() + 25 * 60 * 60 * 1000))
  await page.reload()
}

export async function openSearch(page: Page) {
  await addProduct(page).click()
  const add = page.getByRole('dialog', { name: 'Add product', exact: true })
  await add.getByRole('button', { name: 'Search products', exact: true }).click()
  await expect(add.getByRole('searchbox')).toBeVisible()
}

export async function discard(page: Page) {
  await page.getByRole('button', { name: 'Edit label', exact: true }).click()
  await page.getByRole('button', { name: 'Discard offer', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

// The shorter guide and full verdict share a center. Within either state check every row.
export function positions(page: Page, scope: 'outer' | 'all' = 'all') {
  const regions =
    '.price-box, .price-caption, .price-ruler, .result-unit, .slab, .against, .scoreboard, .scoreboard .picker, .segments, .scope, .rank-pair, .rank-current, .rank-reference, .versus, .reference-rank, .rank-list, .ranked, .rank-number, .offer-actions'
  const details = scope === 'all' ? ', .answer, .verdict, .answer small, .win' : ''
  return page.locator(regions + details).evaluateAll(
    (elements, scope) =>
      elements.map((el) => {
        const { x, y, width, height } = el.getBoundingClientRect()
        // "Saved" and "From …" hug their text, but must keep the same center and height.
        if (el.matches('.price-caption')) return [Math.round(2 * x + width) / 2, y, height]
        if (scope === 'outer' && el.matches('.slab')) return [x, y + height / 2, width]
        if (scope === 'outer' && el.matches('.against'))
          return [x, y - el.parentElement!.getBoundingClientRect().y, width, height]
        return [x, y, width, height]
      }),
    scope,
  )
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
