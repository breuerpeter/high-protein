import { enterPack } from './labels'
import { test, expect, type Page } from '@playwright/test'
import { addProduct, expectEmptyFooter, expectSoloFooter, openSearch } from './navigation'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { readFileSync, readdirSync } from 'node:fs'

test('Pages only caches real build assets as immutable and returns 404 for missing ones', () => {
  const rules = readFileSync('dist/_headers', 'utf8')
    .trim()
    .split(/\n\s*\n/)
  const immutable = rules.filter((rule) => rule.includes('immutable')).map((rule) => rule.split('\n')[0])
  expect(immutable.length).toBeGreaterThan(0)
  for (const path of immutable) {
    expect(path).not.toContain('*')
    expect(readFileSync('dist' + path).length).toBeGreaterThan(0)
  }
  const assets = readdirSync('dist/static').map((file) => '/static/' + file)
  expect(immutable.sort()).toEqual(assets.sort())
  expect(readFileSync('dist/404.html', 'utf8')).not.toContain('type="module"')
  expect(readFileSync('dist/sw.js', 'utf8')).not.toContain('404.html')
})

async function expectReady(page: Page) {
  await expect(page.getByTitle('Ready offline', { exact: true }).first()).toBeVisible()
  expect(await page.evaluate(() => navigator.serviceWorker.controller?.state)).toBe('activated')
}

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const field = (page: Page, label: string) => page.getByLabel(label, { exact: true })
const product = 'Local Skyr'

async function typeCode(page: Page, expected: 'quick label' | 'local' = 'local') {
  await addProduct(page).click()
  await button(page, 'Scan barcode').click()
  await field(page, 'Barcode').fill('012345678905')
  await button(page, 'Use barcode').click()
  if (expected === 'local') await expect(page.getByRole('dialog')).toHaveCount(0)
}

async function saveLabel(page: Page, action: 'Save product' | 'Make preferred' = 'Save product') {
  if (await page.evaluate(() => navigator.onLine)) {
    await page.route('**/api/off/product', (route) => route.fulfill({ status: 404, json: {} }))
  }
  await typeCode(page, 'quick label')
  await expect(field(page, 'Protein on the label')).toBeVisible()
  await expect(page.getByRole('dialog')).toContainText('012345678905')
  await button(page, 'Full label').click()
  await expect(field(page, 'Barcode')).toHaveValue('012345678905')
  await field(page, 'Name').fill(product)
  await page.getByRole('combobox', { name: 'Category', exact: true }).selectOption({ label: 'Skyr' })
  await field(page, 'Usable grams').fill('500')
  await field(page, 'Protein (g)').fill('10.6')
  await field(page, 'Energy (kcal)').fill('65')
  await field(page, 'Offer price').fill('1.29')
  await button(page, action).click()
  await expect(page.locator('.price-caption')).toHaveText('Saved')
}

test('a label saved after an offline cold start matches locally on the next launch', async ({
  context,
  page,
}) => {
  await page.goto('/')
  await expectReady(page)
  await page.close()
  await context.setOffline(true)
  const first = await context.newPage()
  await first.goto('/')
  await expectReady(first)
  await saveLabel(first)
  await first.close()
  const second = await context.newPage()
  await second.goto('/')
  await expectReady(second)
  await typeCode(second)
  await expect(second.getByRole('heading', { name: product })).toBeVisible()
  await expect(field(second, 'Offer price')).toHaveValue('1.29')
  await field(second, 'Offer price').fill('0.99')
  await expect(second.locator('.price-caption')).toContainText('From €1.29')
  await expect(second.locator('.metrics')).toContainText('€0.47')
  await expect(second.locator('.slab,.scoreboard')).toHaveCount(0)
  await button(second, 'Reset price').click()
  await expect(field(second, 'Offer price')).toHaveValue('1.29')
  await expectSoloFooter(second)
  await enterPack(second)
  await button(second, 'My Products').click()
  await expect(second.locator('.product-row')).toHaveCount(2)
  await expect(second.locator('.product-row').filter({ hasText: product })).toContainText('€1.29')
  await button(second, 'Make preferred ' + product).click()
  await expect(button(second, 'Unset preferred ' + product)).toBeVisible()
  await second.reload()
  await button(second, 'My Products').click()
  await expect(button(second, 'Unset preferred ' + product)).toBeVisible()
})

test('an active worker alone cannot promise offline readiness when storage is blocked', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined }))
  await page.goto('/')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await expect(page.getByText(/Storage unavailable/)).toBeVisible()
  await expect(page.getByTitle('Ready offline', { exact: true })).toHaveCount(0)
  await saveLabel(page)
  await button(page, 'Settings').click()
  const pending = page.waitForEvent('download')
  await button(page, 'Export backup').click()
  const stream = await (await pending).createReadStream()
  const content = await stream.toArray()
  const backup = JSON.parse(Buffer.concat(content).toString('utf8'))
  expect(backup.products).toMatchObject([{ name: product, priceCents: 129, barcode: '012345678905' }])
  await page.reload()
  await expectEmptyFooter(page)
})

test('the installed shell opens in a new tab offline and never handles API requests', async ({
  page,
  context,
}) => {
  await page.goto('/')
  await expectReady(page)
  const cached = await page.evaluate(async () => {
    const paths = []
    for (const name of await caches.keys()) {
      for (const request of await (await caches.open(name)).keys()) paths.push(new URL(request.url).pathname)
    }
    return paths
  })
  expect(cached).toEqual(
    expect.arrayContaining([
      '/manifest.webmanifest',
      '/icon-192.png',
      '/icon-512.png',
      '/maskable.png',
      '/apple-touch-icon.png',
      '/index.html',
      expect.stringMatching(/\.js$/),
      expect.stringMatching(/\.css$/),
      expect.stringMatching(/\.woff2$/),
    ]),
  )
  expect(cached.some((path) => path.startsWith('/api/'))).toBe(false)
  await page.close()
  await context.setOffline(true)
  const cold = await context.newPage()
  const response = await cold.goto('/')
  expect(response?.fromServiceWorker()).toBe(true)
  await expectReady(cold)
  await expect(cold).toHaveTitle('proteinz')
  await expect(cold.locator('header,.brand')).toHaveCount(0)
  await expect(cold.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute('href', '/mark.svg')
  expect(cached).toContain('/mark.svg')
  await expect(cold.locator('meta[name="application-name"]')).toHaveAttribute('content', 'proteinz')
  await expect(cold.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute('content', 'proteinz')
  const manifestPage = await context.newPage()
  const manifest = await manifestPage.goto('/manifest.webmanifest')
  expect(await manifest?.json()).toMatchObject({
    name: 'proteinz',
    short_name: 'proteinz',
    id: '/',
    scope: '/',
    display: 'standalone',
    start_url: '/',
  })
  await expect(cold.goto('/api/off/search')).rejects.toThrow()
})

// A separate localhost origin serves the production output, with controllable release failures.
// Routing SW installation through Playwright request mocks is not reliable across browsers.
type Release = 'initial' | 'damaged' | 'broken' | 'valid'
async function withReleases(
  baseURL: string,
  run: (url: string, deploy: (release: Release) => void) => Promise<void>,
) {
  let release: Release = 'initial'
  // Give the second release a visible marker and the matching Workbox revision and integrity.
  const original = await (await fetch(baseURL)).text()
  const updated = original.replace('</title>', ' v2</title>')
  const digest = (html: string) => createHash('sha384').update(html).digest('base64')
  const server = createServer(async (req, res) => {
    const path = req.url ?? '/'
    const upstream = await fetch(baseURL + path)
    res.writeHead(upstream.status, {
      'content-type': upstream.headers.get('content-type') ?? 'application/octet-stream',
      'cache-control': 'no-store',
    })
    if (path === '/sw.js') {
      const source = await upstream.text()
      if (release === 'broken') res.end(source.replace('maskable.png', 'missing-upgrade.png'))
      else if (release === 'valid') {
        res.end(
          source
            .replace(digest(original), digest(updated))
            .replace(/"revision":"[^"]+","url":"index.html"/, '"revision":"v2","url":"index.html"'),
        )
      } else res.end(source)
    } else if (release === 'valid' && (path === '/' || path === '/index.html')) {
      res.end(updated)
    } else if (path === '/maskable.png' && release === 'damaged') {
      res.end('<html>Unexpected fallback content</html>')
    } else res.end(new Uint8Array(await upstream.arrayBuffer()))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const address = server.address()
    if (!address || typeof address === 'string') throw Error('Missing local server address')
    await run(`http://127.0.0.1:${address.port}/`, (version) => {
      release = version
    })
  } finally {
    server.close()
    server.closeAllConnections()
  }
}

test('a fresh launch picks up a new release without a button or a second launch', async ({
  page,
  context,
  baseURL,
}) => {
  await withReleases(baseURL!, async (url, deploy) => {
    await page.goto(url)
    await expectReady(page)
    await saveLabel(page)
    await page.close()
    deploy('valid')
    const cold = await context.newPage()
    await cold.goto(url)
    await expect(cold).toHaveTitle('proteinz v2', { timeout: 10000 })
    await expectReady(cold)
    await expect(button(cold, 'Update app')).toHaveCount(0)
    await context.setOffline(true)
    await cold.reload()
    await expect(cold).toHaveTitle('proteinz v2')
    await expectReady(cold)
    await typeCode(cold)
    await expect(field(cold, 'Offer price')).toHaveValue('1.29')
  })
})

test('opening another copy leaves the first tab and its active comparison on the current release', async ({
  page,
  context,
  baseURL,
}) => {
  await withReleases(baseURL!, async (url, deploy) => {
    await page.goto(url)
    await expectReady(page)
    await saveLabel(page)
    await enterPack(page, 'Arla Skyr Natur')
    await field(page, 'Offer price').fill('1.10')
    await expect(page.getByRole('button', { name: /Comparing with Local Skyr/, pressed: true })).toBeVisible()
    await page.getByRole('button', { name: /Head to head/ }).click()
    await expect(page.getByRole('dialog', { name: 'Head to head' })).toBeVisible()
    deploy('valid')
    const second = await context.newPage()
    await second.goto(url)
    await expectReady(second)
    const waitingState = () => page.evaluate(async () => (await navigator.serviceWorker.ready).waiting?.state)
    await expect.poll(waitingState).toBe('installed')
    await page.bringToFront()
    await expect(page.getByRole('dialog', { name: 'Head to head' })).toBeVisible()
    await button(page, 'Close').click()
    await expect(page.getByRole('button', { name: /Comparing with Local Skyr/, pressed: true })).toBeVisible()
    await expect(field(page, 'Offer price')).toHaveValue('1.10')
    await expect(page.locator('.metrics')).toContainText('€0.56')
    await expect(page.locator('.slab')).toContainText('Local Skyr')
    await expect(second).toHaveTitle('proteinz')
    expect(await waitingState()).toBe('installed')
    await page.close()
    await second.bringToFront()
    await second.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await expect(second).toHaveTitle('proteinz v2')
    await expectReady(second)
  })
})

test('a failed update leaves the app usable and a valid one waits silently during a comparison', async ({
  page,
  baseURL,
}) => {
  await withReleases(baseURL!, async (url, deploy) => {
    await page.goto(url)
    await expectReady(page)
    await enterPack(page)
    await saveLabel(page, 'Make preferred')
    // A worker can remain registered while an asset is evicted. A 200 response
    // with an incorrect body must not restore the readiness indicator.
    deploy('damaged')
    await page.evaluate(async () => {
      for (const name of await caches.keys()) {
        const cache = await caches.open(name)
        await cache.delete('/maskable.png', { ignoreSearch: true })
      }
    })
    await page.reload()
    await button(page, 'Settings').click()
    const retry = button(page, 'Retry offline setup')
    await expect(retry).toBeVisible()
    await expect(page.getByTitle('Ready offline', { exact: true })).toHaveCount(0)
    deploy('initial')
    await retry.click()
    await button(page, 'Close').click()
    await expectReady(page)
    const update = () =>
      page.evaluate(async () => {
        const registration = await navigator.serviceWorker.ready
        const worker = new Promise<ServiceWorker>((resolve) => {
          registration.addEventListener('updatefound', () => resolve(registration.installing!), {
            once: true,
          })
        })
        await registration.update()
        const next = await worker
        return new Promise<ServiceWorkerState>((resolve) => {
          const check = () => {
            if (next.state !== 'installing') resolve(next.state)
          }
          next.addEventListener('statechange', check)
          check()
        })
      })
    await typeCode(page)
    await expect(field(page, 'Offer price')).toHaveValue('1.29')
    await field(page, 'Offer price').fill('0.99')
    deploy('broken')
    expect(await update()).toBe('redundant')
    await expect(field(page, 'Offer price')).toHaveValue('0.99')
    deploy('valid')
    expect(await update()).toBe('installed')
    await expect(button(page, 'Update app')).toHaveCount(0)
    await expect(
      page.getByText(/Finish the current offer before updating|A new version is ready/),
    ).toHaveCount(0)
    await button(page, 'My Products').click()
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await button(page, 'Close').click()
    await expect(field(page, 'Offer price')).toHaveValue('0.99')
    await expect(page.locator('.metrics')).toContainText('€0.47')
    await button(page, 'Reset price').click()
    await expect(button(page, 'Update app')).toHaveCount(0)
    await button(page, 'My Products').click()
    await expect(page.locator('.product-row')).toHaveCount(2)
    await expect(page.locator('.product-row').filter({ hasText: product })).toContainText('€1.29')
    await expect(button(page, 'Unset preferred ' + product)).toBeVisible()
    await button(page, 'Close').click()
    await openSearch(page)
    await page.getByRole('searchbox').fill('Skyr')
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await expect(page.getByRole('searchbox')).toHaveValue('Skyr')
    await button(page, 'Clear search').click()
    await expect(page).toHaveTitle('proteinz')
    await button(page, 'Close').click()
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await expect(page).toHaveTitle('proteinz v2')
    await expectReady(page)
  })
})

test('close the entire browser, reopen offline, save, and reopen again', async ({
  playwright,
  baseURL,
}, info) => {
  const engine = process.env.COLD_WEBKIT ? playwright.webkit : playwright.chromium
  const launch = () =>
    engine.launchPersistentContext(info.outputPath('profile'), {
      locale: 'en-IE',
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      executablePath: process.env.WEBKIT_EXECUTABLE,
    })
  let context = await launch()
  async function open(offline: boolean) {
    await context.setOffline(offline)
    const tab = context.pages()[0] ?? (await context.newPage())
    await tab.goto(baseURL!)
    await expectReady(tab)
    return tab
  }
  try {
    const tab = await open(false)
    await saveLabel(tab)
    await context.close()
    context = await launch()
    const cold = await open(true)
    await typeCode(cold)
    await expect(field(cold, 'Offer price')).toHaveValue('1.29')
    await field(cold, 'Offer price').fill('0.99')
    await cold.getByRole('button', { name: /Update saved price/ }).click()
    await expect(cold.locator('.price-caption')).toHaveText('Saved')
    await expect(field(cold, 'Offer price')).toHaveValue('0.99')
    await context.close()
    context = await launch()
    const next = await open(true)
    await typeCode(next)
    await expect(field(next, 'Offer price')).toHaveValue('0.99')
  } finally {
    await context.close()
  }
})
