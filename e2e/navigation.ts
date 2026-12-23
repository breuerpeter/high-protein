import { expect, type Page } from '@playwright/test'

async function openProducts(page: Page) {
  await page.getByRole('button', { name: 'My Products', exact: true }).click()
  return page.getByRole('dialog', { name: 'My Products', exact: true })
}

export async function openSearch(page: Page) {
  await page.getByRole('button', { name: 'Add product', exact: true }).click()
  const add = page.getByRole('dialog', { name: 'Add product', exact: true })
  await add.getByRole('button', { name: 'Search products', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Compare another', exact: true })).toBeVisible()
}

export async function discard(page: Page) {
  const products = await openProducts(page)
  await products.getByRole('button', { name: 'Discard', exact: true }).click()
  await expect(products).toHaveCount(0)
}
