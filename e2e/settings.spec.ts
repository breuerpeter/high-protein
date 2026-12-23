import { expect, test } from '@playwright/test'

test('the target lives on Compare, installation help is visible and offline readiness is quiet', async ({
  page,
  context,
}) => {
  await page.goto('/')
  const ready = page.getByTitle('Ready offline', { exact: true })
  await expect(ready).toBeVisible()
  await expect(ready).toHaveAccessibleName('Ready offline')
  await expect(ready).not.toContainText('Ready offline')
  await expect(page.getByRole('status')).toHaveCount(0)
  await expect(page.getByLabel('Protein target')).toBeVisible()
  await page.getByRole('button', { name: 'Settings' }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByLabel('Protein target')).toHaveCount(0)
  await expect(sheet.getByRole('heading', { name: 'Install this app' })).toBeVisible()
  await expect(sheet.getByText(/In Safari/)).toBeVisible()
  await expect(sheet.getByText(/In Chrome/)).toBeVisible()
  await page.getByRole('button', { name: 'Close' }).click()
  await context.setOffline(true)
  await expect(ready.getByRole('status')).toHaveText('Offline')
})
