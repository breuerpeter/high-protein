import { expect, type Page } from '@playwright/test'

export async function openSearch(page: Page) {
  await page.getByRole('button', { name: 'Add product', exact: true }).click()
  const add = page.getByRole('dialog', { name: 'Add product', exact: true })
  await add.getByRole('button', { name: 'Search products', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Compare another', exact: true })).toBeVisible()
}

export async function discard(page: Page) {
  await page.getByRole('button', { name: 'Edit label', exact: true }).click()
  await page.getByRole('button', { name: 'Discard offer', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}
