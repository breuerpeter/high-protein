import { test, expect, type Page } from '@playwright/test'
import { addProduct } from './navigation'

// Fixed black/white module patterns. The actual bundled decoder reads the pixels.
const codes = {
  '3017620422003':
    '10100011010011001001000100001010011011000110101010101110011011001101100111001011100101000010101',
  '034000470693':
    '10100011010111101010001100011010001101000110101010101110010001001110010101000011101001000010101',
  '96385074': '1010001011010111101111010110111010101001110111001010001001011100101',
}

async function camera(page: Page, bars: string, native = false) {
  await page.addInitScript(
    ({ bars, native }) => {
      Object.defineProperty(window, 'BarcodeDetector', {
        value: native
          ? class {
              static getSupportedFormats() {
                return Promise.resolve(['ean_8', 'ean_13', 'upc_a'])
              }
              detect() {
                return Promise.resolve([{ rawValue: '96385074' }])
              }
            }
          : undefined,
      })
      navigator.mediaDevices.getUserMedia = async () => {
        const canvas = document.createElement('canvas')
        canvas.width = 480
        canvas.height = 260
        const ctx = canvas.getContext('2d')!
        const stream = canvas.captureStream(12)
        const [track] = stream.getTracks()
        Reflect.set(window, 'testTrack', track)
        const timer = setInterval(() => {
          if (track.readyState === 'ended') return clearInterval(timer)
          ctx.fillStyle = 'white'
          ctx.fillRect(0, 0, 480, 260)
          ctx.fillStyle = 'black'
          for (let i = 0; i < bars.length; i++) {
            if (bars[i] === '1') ctx.fillRect(50 + i * 4, 50, 4, 160)
          }
        }, 60)
        return stream
      }
    },
    { bars, native },
  )
}

const trackState = (page: Page) => page.evaluate(() => Reflect.get(window, 'testTrack')?.readyState)
const scan = (page: Page) => addProduct(page).click()

for (const [code, bars] of Object.entries(codes)) {
  test('offline fallback decodes ' + code + ' and releases camera', async ({ page, context }) => {
    await camera(page, bars)
    await page.goto('/')
    await expect(page.getByTitle('Ready offline', { exact: true }).first()).toBeVisible()
    await context.setOffline(true)
    await page.reload()
    expect(await trackState(page)).toBeUndefined()
    await scan(page)
    await expect(page.getByLabel('Protein on the label', { exact: true })).toBeVisible()
    await expect(page.getByRole('dialog')).toContainText(code)
    await expect(page.getByLabel('Name', { exact: true })).toHaveCount(0)
    expect(await trackState(page)).toBe('ended')
  })
}

test('cancel and background release the camera', async ({ page }) => {
  await camera(page, '')
  await page.goto('/')
  await scan(page)
  await expect.poll(() => trackState(page)).toBe('live')
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  expect(await trackState(page)).toBe('ended')
  await scan(page)
  await expect.poll(() => trackState(page)).toBe('live')
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect.poll(() => trackState(page)).toBe('ended')
})

test('switching from Add to search or manual entry releases the active camera', async ({ page }) => {
  await camera(page, '')
  await page.goto('/')
  for (const name of ['Search products', 'Enter manually']) {
    await scan(page)
    await expect.poll(() => trackState(page)).toBe('live')
    await page.getByRole('button', { name, exact: true }).click()
    await expect.poll(() => trackState(page)).toBe('ended')
    if (name === 'Enter manually') {
      await expect(page.getByLabel('Protein on the label', { exact: true })).toBeVisible()
      await page.getByLabel('Protein (g)', { exact: true }).fill('20')
      await page.getByRole('button', { name: 'Use label' }).click()
      await expect(page.getByRole('dialog')).toHaveCount(0)
    } else {
      await expect(page.getByRole('searchbox')).toBeVisible()
      await page.getByRole('button', { name: 'Close', exact: true }).click()
    }
  }
  // With a working camera, completing a manual label should still leave Scan as the default.
  await scan(page)
  await expect.poll(() => trackState(page)).toBe('live')
})

test('one unknown scan releases the camera, looks up the code once and focuses price', async ({ page }) => {
  const requests: unknown[] = []
  await page.route('**/api/off/*', (route) => {
    requests.push(route.request().postDataJSON())
    return route.fulfill({
      json: {
        product: {
          code: '96385074',
          product_name_de: 'Scanned Skyr',
          quantity: '450 g',
          nutrition_data_per: '100g',
          nutriments: { proteins_100g: 11, 'energy-kcal_100g': 63 },
        },
      },
    })
  })
  await camera(page, '', true)
  await page.goto('/')
  await scan(page)
  await expect(page.getByRole('heading', { name: 'Scanned Skyr' })).toBeVisible()
  const price = page.getByLabel('Offer price', { exact: true })
  await expect(price).toBeFocused()
  await expect(price).toHaveValue('')
  expect(requests).toEqual([{ code: '96385074' }])
  expect(await trackState(page)).toBe('ended')
})

test('permission denied leaves manual codes available and validates check digits', async ({ page }) => {
  await page.route('**/api/off/product', (route) => route.fulfill({ status: 404, json: {} }))
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException('Denied', 'NotAllowedError')
    }
  })
  await page.goto('/')
  await scan(page)
  await expect(page.getByText(/Camera unavailable/)).toBeVisible()
  const input = page.getByLabel('Barcode', { exact: true })
  await input.fill('96385075')
  await page.getByRole('button', { name: 'Use barcode' }).click()
  await expect(page.getByText(/Check the barcode length/)).toBeVisible()
  await input.fill('96385074')
  await page.getByRole('button', { name: 'Use barcode' }).click()
  await expect(page.getByText(/No match\./)).toBeVisible()
  await expect(page.getByRole('dialog')).toContainText('96385074')
  await expect(page.getByLabel('Protein on the label', { exact: true })).toBeVisible()
})

test('rescan a saved UPC-A on an offline cold launch', async ({ page, context }) => {
  await camera(page, codes['034000470693'])
  await page.goto('/')
  await expect(page.getByTitle('Ready offline', { exact: true }).first()).toBeVisible()
  await context.setOffline(true)
  await scan(page)
  await expect(page.getByRole('dialog')).toContainText('034000470693')
  await page.getByRole('button', { name: 'Full label' }).click()
  await expect(page.getByLabel('Barcode', { exact: true })).toHaveValue('034000470693')
  await page.getByLabel('Name', { exact: true }).fill('Store Skyr')
  await page.getByRole('combobox', { name: 'Category', exact: true }).selectOption({ label: 'Skyr' })
  await page.getByLabel('Usable grams').fill('450')
  await page.getByLabel('Protein (g)', { exact: true }).fill('11')
  await page.getByLabel('Energy (kcal)').fill('63')
  await page.getByLabel('Offer price', { exact: true }).fill('1.10')
  await page.getByRole('button', { name: 'Save product', exact: true }).click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await page.close()
  const cold = await context.newPage()
  await camera(cold, codes['034000470693'])
  await cold.goto('/')
  await scan(cold)
  await expect(cold.getByRole('dialog', { name: 'Add product' })).toHaveCount(0)
  await expect(cold.getByRole('heading', { name: 'Store Skyr' })).toBeVisible()
  await expect(cold.getByLabel('Offer price', { exact: true })).toHaveValue('1.10')
  await expect.poll(() => trackState(cold)).toBe('ended')
})
