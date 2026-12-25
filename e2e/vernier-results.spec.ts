import { comparison, enterPack } from './labels'
import { expectSoloFooter, expectUncovered, positions, startNextTrip } from './navigation'
import { expect, test, type Page } from '@playwright/test'

test('Rankings group the selected pair above the other choices and restore the sorted list on Stop', async ({
  page,
}) => {
  await comparison(page)
  const stop = page.getByRole('button', { name: 'Stop comparing' })
  await expect(stop).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const fixed = () =>
    page.locator('.price-ruler,.result-unit,.metrics strong,.offer-actions').evaluateAll((nodes) =>
      nodes.map((el) => {
        const { x, y, width, height } = el.getBoundingClientRect()
        return [x, y, width, height, getComputedStyle(el).fontSize]
      }),
    )
  const baseline = await fixed()
  const peers = page.locator('.rank-list .ranked')
  const hint = page.getByText('Compare with…', { exact: true })
  const pair = page.locator('.rank-pair')
  const reference = pair.locator('.rank-reference')
  await expect(reference).toBeInViewport({ ratio: 1 })
  await expect(peers).toHaveCount(2)
  await expect(hint).toHaveCount(0)
  await expect(peers.first()).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: 'Add product' })).toBeInViewport({ ratio: 1 })
  await stop.click()
  await expect(page.locator('.slab,.goal,.win')).toHaveCount(0)
  await expect(hint).toBeVisible()
  await expect(peers.last()).toBeInViewport({ ratio: 1 })
  await expect(peers).toHaveCount(3)
  await expect(reference).toHaveCount(0)
  await expect(peers.locator('.peer-name')).toHaveText([
    'ja! Speisequark Magerstufe',
    'ja! Skyr Natur',
    'Arla Der Cremige Natur',
  ])
  await expect(page.locator('.rank-current')).toContainText('Arla Skyr Natur')
  await expect(peers.filter({ hasText: 'Arla Skyr Natur' })).toHaveCount(0)
  expect(await fixed()).toEqual(baseline)
  const labels = peers.locator('.grow, .amount')
  const before = await labels.allTextContents()
  const solo = await positions(page)
  for (const amount of ['0.78', '1.22', '1.23', '', '1.', '1.10']) {
    await price(page).fill(amount)
    expect(await positions(page)).toEqual(solo)
    await expect(labels).toHaveText(before)
  }
  await page.getByRole('button', { name: /Compare against ja! Skyr Natur/ }).click()
  await expect(page.locator('.verdict')).toHaveText('€0.05 cheaper')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await fixed()).toEqual(baseline)
  await expect(hint).toHaveCount(0)
  await expect(pair).toHaveAccessibleName(/Arla Skyr Natur.*ja! Skyr Natur/)
  await expect(pair.getByRole('button')).toHaveCount(0)
  await expect(pair.locator('.rank-current')).toContainText('Arla Skyr Natur')
  await expect(reference.locator('.peer-name')).toHaveText('ja! Skyr Natur')
  await expect(reference.getByRole('img', { name: 'Preferred' })).toBeVisible()
  await expect(reference.locator('.reference-rank')).toHaveText('3 of 4')
  await expect(reference).toContainText('500 g · €1.29')
  await expect(reference.locator('.amount')).toHaveText('€0.61')
  await expect(reference.locator('.versus')).toHaveText('VS')
  await expect(page.locator('.versus')).toHaveCount(1)
  await expect(peers.locator('.peer-name')).toHaveText([
    'ja! Speisequark Magerstufe',
    'Arla Der Cremige Natur',
  ])
  await reference.click()
  await expect(reference).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.against .star, .against small')).toHaveCount(0)
  await expect(page.locator('.scoreboard')).not.toContainText(/Current|Date unknown|Rank by|saved product/)
})

test('the dial product stays pinned and alternatives keep their places while ranks change', async ({
  page,
}) => {
  await comparison(page)
  const current = page.locator('.rank-current')
  const reference = page.locator('.rank-reference')
  const peers = page.locator('.ranked')
  await expect(current).toContainText('Arla Skyr Natur')
  await expect(current.getByRole('button')).toHaveCount(0)
  await expect(current).toHaveAttribute('aria-current', 'true')
  await expect(page.locator('.scope')).toHaveText(['Skyr', 'All products'])
  await page.evaluate(() => document.fonts.ready)
  const geometry = await positions(page, 'outer')
  const names = await peers.locator('.peer-name').allTextContents()
  // €1.19–€1.22 is a tie with ja! Skyr at 25 g. Quark leads at €0.50.
  for (const [amount, rank, cost, peerRank, numbers] of [
    ['1.10', '2 of 4', '€0.56', '3 of 4', ['1', '4']],
    ['1.20', '2 of 4', '€0.61', '2 of 4', ['1', '4']],
    ['1.23', '3 of 4', '€0.62', '2 of 4', ['1', '4']],
    ['3', '4 of 4', '€1.52', '2 of 4', ['1', '3']],
    ['1.', '—', '—', '2 of 3', ['1', '3']],
    ['0.78', '1 of 4', '€0.39', '3 of 4', ['2', '4']],
  ] as const) {
    await price(page).fill(amount)
    await expect(current.locator('strong')).toHaveText(rank)
    await expect(current.locator('.amount')).toHaveText(cost)
    await expect(reference.locator('.reference-rank')).toHaveText(peerRank)
    await expect(reference.locator('.amount')).toHaveText('€0.61')
    await expect(peers.locator('.rank-number')).toHaveText([...numbers])
    await expect(peers.locator('.peer-name')).toHaveText(names)
    expect(await positions(page, 'outer')).toEqual(geometry)
  }
  await page.getByRole('button', { name: 'Skyr', exact: true }).click()
  await expect(current.locator('strong')).toHaveText('1 of 3')
  await expect(reference.locator('.reference-rank')).toHaveText('2 of 3')
  await expect(peers.locator('.rank-number')).toHaveText(['3'])
  await page.getByLabel('Rank by').selectOption('calories')
  await expect(current.locator('.amount')).toHaveText('143 kcal')
  await expect(current.locator('strong')).toHaveText('1 of 3')
  await expect(reference.locator('.amount')).toHaveText('153 kcal')
  await expect(reference.locator('.reference-rank')).toHaveText('2 of 3')
  await expect(page.locator('.against')).toContainText('ja! Skyr Natur')
})

test('rank numbers appear only once two packs have comparable values without shifting the rows', async ({
  page,
}) => {
  await page.goto('/')
  await enterPack(page, 'Arla Skyr Natur')
  await enterPack(page, 'Speisequark')
  await price(page).fill('1.19')
  await enterPack(page, 'ja! Skyr Natur')
  await page.evaluate(() => document.fonts.ready)
  const current = page.locator('.rank-current strong')
  const numbers = page.locator('.rank-number')
  const quark = page.getByRole('button', { name: /Compare against ja! Speisequark/ })
  const before = await positions(page)
  // Quark is the only priced product. €1.19 × 25 / 59 = €0.50.
  await expect(current).toHaveText('')
  await expect(numbers).toHaveText(['', ''])
  await expect(quark.locator('.amount')).toHaveText('€0.50')
  await expect(quark).not.toHaveAccessibleDescription(/Rank/)
  await expect(page.getByRole('button', { name: /Compare against Arla Skyr Natur/ })).toBeVisible()
  await price(page).fill('1.29')
  await expect(current).toHaveText('2 of 2')
  await expect(numbers).toHaveText(['1', '—'])
  await expect(quark).toHaveAccessibleDescription(/Rank 1/)
  expect(await positions(page)).toEqual(before)
  // The Skyr scope leaves only the active price. Do not claim "1 of 1".
  await click(page, 'Skyr')
  await expect(current).toHaveText('')
  await expect(numbers).toHaveText([''])
  await click(page, 'All products')
  await expect(current).toHaveText('2 of 2')
  await price(page).fill('')
  await expect(numbers).toHaveText(['', ''])
  expect(await positions(page)).toEqual(before)
  // At 25 g protein the three packs supply 143, 144 and 153 kcal, regardless of prices.
  await page.getByLabel('Rank by').selectOption('calories')
  await expect(current).toHaveText('3 of 3')
  await expect(numbers).toHaveText(['1', '2'])
  // Only the pinned pair belongs to Skyr. No second choice or unearned cost rank.
  await page.getByRole('button', { name: /Compare against Arla Skyr Natur/ }).click()
  await click(page, 'Skyr')
  await expect(page.locator('.ranked, .rank-hint')).toHaveCount(0)
  await expect(page.locator('.reference-rank')).toHaveText('1 of 2')
  await page.getByLabel('Rank by').selectOption('cost')
  await expect(page.locator('.reference-rank')).toHaveText('')
  await expect(page.locator('.rank-reference .versus')).toHaveText('VS')
  await expect(page.locator('.verdict')).toHaveText('Enter either shelf price')
  await click(page, 'All products')
  await expect(quark).toBeVisible()
  await price(page).fill('1.29')
  await expect(current).toHaveText('2 of 2')
  await expect(page.locator('.reference-rank')).toHaveText('')
  await expect(page.locator('.rank-reference .amount')).toHaveText('—')
})

test('switching ranking criteria keeps the dial still and leaves the index in Head to head', async ({
  page,
}) => {
  await comparison(page)
  const sort = page.getByLabel('Rank by')
  await expect(sort).toHaveValue('cost')
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [320, 640],
    [390, 844],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    const baseline = await positions(page)
    const target = page.getByLabel('Protein target')
    await target.selectOption('50')
    await expect(target).toHaveValue('50')
    await expect(page.locator('.win')).toContainText('€1.20')
    expect(await positions(page), width + ' at 50 g').toEqual(baseline)
    await target.selectOption('25')
    await expect(target).toHaveValue('25')
    await expect(page.locator('.win')).toContainText('€1.20')
    for (const criterion of ['balanced', 'calories', 'cost']) {
      await sort.selectOption(criterion)
      await expect(sort).toHaveValue(criterion)
      expect(await positions(page), width + ' ' + criterion).toEqual(baseline)
    }
  }
  await sort.selectOption('balanced')
  await expect(page.locator('.slab')).not.toContainText('Balanced index')
  await page.getByRole('button', { name: /Head to head/ }).click()
  await expect(page.getByRole('row', { name: /Balanced index/ }).locator('td')).toHaveText(['106.6', '100.0'])
})

const price = (page: Page) => page.getByLabel('Offer price', { exact: true })

test('switching peers takes one tap and opens details only on a verdict tap', async ({ page }) => {
  await comparison(page)
  await page.setViewportSize({ width: 320, height: 640 })
  await expect(page.locator('.scope')).toHaveCount(2)
  await page.evaluate(() => document.fonts.ready)
  // Short screens scroll the page to the rows. Measure once the choice is on screen.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  const baseline = await positions(page)
  const sheet = page.getByRole('dialog')
  await page.getByRole('button', { name: /Compare against ja! Speisequark/ }).click()
  await expect(sheet).toHaveCount(0)
  await expect(price(page)).toHaveValue('1.10')
  await expect(page.locator('.slab')).toContainText('Speisequark')
  await expect(page.locator('.win')).toContainText('€0.99')
  await expect(page.locator('.rank-reference .peer-name')).toHaveText('ja! Speisequark Magerstufe')
  await expect(page.locator('.rank-reference .reference-rank')).toHaveText('1 of 4')
  await expect(page.locator('.rank-list .peer-name')).toHaveText(['ja! Skyr Natur', 'Arla Der Cremige Natur'])
  expect(await positions(page)).toEqual(baseline)
  await page.getByRole('button', { name: /Head to head/ }).click()
  await expect(sheet).toHaveAccessibleName('Head to head')
  await expect(sheet).toContainText('Speisequark')
  await expect(sheet.getByRole('button')).toHaveCount(1)
  await expect(sheet.getByRole('button')).toHaveAccessibleName('Close')
  await page.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Stop comparing' }).click()
  await expect(page.locator('.slab')).toHaveCount(0)
  await page.getByRole('button', { name: /Compare against ja! Skyr Natur/ }).click()
  await expect(page.locator('.slab')).toContainText('ja! Skyr Natur')
})

test('only meaningful controls appear with no products, a saved price or a peer in another category', async ({
  page,
}) => {
  await page.route('**/api/**', (route) => route.abort())
  await page.goto('/')
  await enterPack(page, 'Arla Skyr Natur')
  const results = page.locator('.results')
  await expect(results.locator('.metrics strong')).toHaveText('—')
  await expect(results.locator('.slab, .scoreboard')).toHaveCount(0)
  await page.evaluate(() => document.fonts.ready)
  const noPeers = await positions(page)
  await price(page).fill('1.10')
  expect(await positions(page)).toEqual(noPeers)
  // 450 g × 11% protein yields 49.5 g. €1.10 × 25 / 49.5 rounds to €0.56.
  await expect(results.locator('.metrics strong')).toHaveText('€0.56')
  await click(page, 'Save product')
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await expect(results.locator('.win,.scoreboard,.slab')).toHaveCount(0)
  await expect(results.getByLabel('Rank by')).toHaveCount(0)
  await enterPack(page, 'Speisequark')
  await expect(results.locator('.scoreboard, .ranked')).toHaveCount(0)
  await expect(results.locator('.against small')).toHaveCount(0)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(results.locator('.slab')).toContainText('Arla Skyr Natur')
  // 59 g in this pack. The full pack breaks even at €1.10 × 59 / 49.5 = €1.3111…
  await expect(results.locator('.verdict')).toHaveText('Pay up to €1.31')
  await expect(results.locator('.win')).toHaveCount(0)
  const pair = await positions(page, 'outer')
  await price(page).fill('1.19')
  expect(await positions(page, 'outer')).toEqual(pair)
  await expect(results.locator('.ranked')).toHaveCount(0)
  await expect(results.locator('.win')).toContainText('€1.31')
  await expect(results.getByLabel('Rank by')).toHaveCount(0)
})

test('unavailable prices preserve both scopes, the valid threshold and a still dial', async ({ page }) => {
  await comparison(page)
  await expect(page.locator('.scope')).toHaveCount(2)
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [320, 640],
    [390, 844],
    [900, 810],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    const baseline = await positions(page, 'outer')
    const labels = () =>
      page.locator('.metrics span').evaluateAll((elements) =>
        elements.map((el) => {
          const { x, y } = el.getBoundingClientRect()
          return [x, y]
        }),
      )
    const labelPositions = await labels()
    for (const [amount, cost] of [
      ['0.78', '€0.39'],
      ['1.20', '€0.61'],
      ['1.42', '€0.72'],
      ['1980000000000', '€1000000000000.00'],
      ['', '—'],
      ['1.', '—'],
      ['0', '—'],
      ['1.10', '€0.56'],
    ]) {
      await price(page).fill(amount)
      await expect(page.locator(cost === '—' ? '.verdict' : '.win')).toContainText('€1.20')
      await expect(page.locator('.metrics strong')).toHaveText(cost)
      if (cost === '—') {
        await expect(page.locator('.rank-current strong')).toHaveText('—')
        expect((await page.locator('.slab').boundingBox())!.height).toBeLessThan(130)
      }
      expect(await positions(page, 'outer'), width + ' ' + amount).toEqual(baseline)
      expect(await labels(), width + ' ' + amount).toEqual(labelPositions)
    }
  }
})

test('filtering keeps the comparison visible but leaves an out-of-scope peer unranked', async ({ page }) => {
  await comparison(page)
  await page.getByRole('button', { name: /Compare against ja! Speisequark/ }).click()
  await click(page, 'Skyr')
  const pair = page.locator('.rank-pair')
  await expect(pair.locator('.rank-current strong')).toHaveText('1 of 3')
  await expect(pair.locator('.rank-reference .peer-name')).toHaveText('ja! Speisequark Magerstufe')
  await expect(pair.locator('.reference-rank')).toHaveText('')
  await expect(pair.locator('.versus')).toHaveText('VS')
  await expect(pair.locator('.rank-reference .amount')).toHaveText('€0.50')
  await expect(page.locator('.rank-list .rank-number')).toHaveText(['2', '3'])
  await expect(page.locator('.against b')).toContainText('ja! Speisequark')
  await click(page, 'All products')
  await expect(pair.locator('.reference-rank')).toHaveText('1 of 4')
  await expect(page.locator('.rank-list .rank-number')).toHaveText(['3', '4'])
})

test('choosing the last visible product pins it directly under the offer when the card appears', async ({
  page,
}) => {
  await comparison(page)
  await click(page, 'Stop comparing')
  const last = page.locator('.ranked').last()
  await expect(last).toBeInViewport({ ratio: 1 })
  await last.click()
  const selected = page.locator('.rank-pair .rank-reference')
  await expect(selected.locator('.peer-name')).toHaveText('Arla Der Cremige Natur')
  await expect(selected.locator('.reference-rank')).toHaveText('4 of 4')
  await expect(selected.locator('.versus')).toBeInViewport({ ratio: 1 })
  await expect(selected).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.rank-list .rank-number')).toHaveText(['1', '3'])
  await expect(page.locator('.verdict')).toBeInViewport({ ratio: 1 })
})

test('keyboard selection moves focus to the pair and keeps the trial, scope and sort', async ({ page }) => {
  await comparison(page)
  const sort = page.getByLabel('Rank by')
  await expect(sort).toHaveValue('cost')
  await page.evaluate(() => document.fonts.ready)
  await price(page).fill('1.23')
  await price(page).blur()
  await sort.selectOption('calories')
  await expect(page.locator('.rank-list .amount').first()).toContainText('kcal')
  const skyr = page.getByRole('button', { name: /^Skyr/ })
  await skyr.click()
  const next = page.getByRole('button', {
    name: /Compare against Arla Der Cremige/,
  })
  await next.focus()
  await next.press('Enter')
  const pair = page.locator('.rank-pair')
  await expect(pair).toHaveAccessibleName(/Arla Skyr Natur.*Arla Der Cremige/)
  await expect(pair).toBeFocused()
  await expect(skyr).toHaveAttribute('aria-pressed', 'true')
  await expect(sort).toHaveValue('calories')
  await expect(price(page)).toHaveValue('1.23')
})

test('the pair stays in view above a long scrolled list through peer and price changes', async ({ page }) => {
  await comparison(page)
  // Give the list more entries than fit on a phone, even after pinning two of them.
  for (const name of ['Miil Magerquark', 'Harzer Rolle', 'Schwarzwaldmilch Magerstufe']) {
    await enterPack(page, name)
    await price(page).fill('1.23')
  }
  await price(page).blur()
  const pair = page.locator('.rank-pair')
  await expect(pair.locator('.rank-reference .peer-name')).toHaveText('ja! Skyr Natur')
  const list = page.locator('.rank-list')
  await expect(list.locator('.ranked')).toHaveCount(5)
  const target = list.getByRole('button', { name: /Compare against Arla Der Cremige/ })
  const beforeScroll = await pair.boundingBox()
  await list.evaluate((el) => {
    el.scrollTop = el.scrollHeight
  })
  const offset = () => list.evaluate((el) => el.scrollTop)
  const initial = await offset()
  expect(initial).toBeGreaterThan(0)
  await expect(target).toBeInViewport({ ratio: 1 })
  await expect(pair).toBeInViewport({ ratio: 1 })
  expect(await pair.boundingBox()).toEqual(beforeScroll)
  await target.click()
  await expect(pair.locator('.rank-reference .peer-name')).toHaveText('Arla Der Cremige Natur')
  await expect(target).toHaveCount(0)
  await expect(list.getByRole('button', { name: /Compare against ja! Skyr Natur/ })).toHaveCount(1)
  expect(await offset()).toBe(initial)
  expect(await pair.boundingBox()).toEqual(beforeScroll)
  const layout = await positions(page)
  const peers = list.locator('.ranked')
  const labels = peers.locator('.grow, .amount')
  const before = await labels.allTextContents()
  const slider = page.getByRole('slider', { name: 'Adjust offer price' })
  const box = (await slider.boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + box.height * 0.8
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (const dx of [30, 60, 120, -120]) {
    await page.mouse.move(x + dx, y, { steps: 3 })
    expect(await positions(page)).toEqual(layout)
    await expect(labels).toHaveText(before)
    expect(await offset()).toBe(initial)
  }
  await page.mouse.up()
  await expect(price(page)).not.toHaveValue('1.23')

  // On short screens the page itself scrolls. Keep both names above the choices.
  await page.setViewportSize({ width: 568, height: 360 })
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect(pair).toBeInViewport({ ratio: 1 })
  await expectUncovered(peers.last())
})

test('nutrition groups label values under a single unit heading', async ({ page }) => {
  await comparison(page)
  await page.getByRole('button', { name: 'Nutrition & sources' }).click()
  const facts = page.getByRole('dialog')
  await expect(facts.getByRole('heading', { name: /per 100 g/i })).toHaveCount(1)
  await expect(facts.getByText('Salt', { exact: true })).toBeVisible()
  await expect(facts.getByText(/Not listed/i)).toContainText(
    /Fiber, Fat, Saturated fat, Carbohydrate, Sugars/i,
  )
  await expect(facts.getByText('Product details')).toHaveCount(0)
  const source = facts.getByRole('link', { name: /Product source/ })
  await expect(source).toBeVisible()
  expect((await source.boundingBox())!.height).toBeGreaterThanOrEqual(44)
})

const click = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click()
async function saveSample(page: Page) {
  await page.goto('/')
  await enterPack(page)
  await page.getByLabel('Offer price', { exact: true }).fill('1.10')
  await click(page, 'Save product')
  await expect(page.locator('.price-caption')).toHaveText('Saved')
}

test('an earlier trip’s saved favorite does not start a comparison, and stopping keeps the trial', async ({
  page,
}) => {
  await saveSample(page)
  await enterPack(page, 'Speisequark')
  await click(page, 'My Products')
  await click(page, 'Make preferred Arla Skyr Natur')
  await expect(page.getByRole('button', { name: 'Unset preferred Arla Skyr Natur' })).toBeVisible()
  await click(page, 'Close')
  await startNextTrip(page)
  await expectSoloFooter(page)
  await expect(page.locator('.slab,.goal,.win,.scoreboard')).toHaveCount(0)
  await enterPack(page, 'ja! Skyr Natur')
  await price(page).fill('0.78')
  await expect(page.locator('.slab,.goal,.win')).toHaveCount(0)
  await page.locator('.ranked').click()
  await expect(page.locator('.slab')).toContainText('Arla Skyr Natur')
  await click(page, 'Stop comparing')
  await expect(price(page)).toHaveValue('0.78')
  await expect(page.locator('.slab,.goal,.win')).toHaveCount(0)
  await expect(page.locator('.ranked .star')).toHaveCount(1)
})

test('one category shares one ranking during price entry, dragging and peer selection', async ({ page }) => {
  await saveSample(page)
  await enterPack(page, 'Arla Der Cremige')
  await price(page).fill('1.99')
  await click(page, 'Save product')
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await click(page, 'Stop comparing')
  await enterPack(page, 'ja! Skyr Natur')
  const rank = page.locator('.rank-current')
  await expect(page.locator('.scope')).toHaveCount(0)
  await expect(rank).toContainText('ja! Skyr Natur')
  await expect(rank.locator('strong')).toHaveText('—')
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [320, 640],
    [390, 844],
    [900, 810],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    const baseline = await positions(page)
    for (const raw of ['0.97', '1.29', '', '1.', '1.29']) {
      await price(page).fill(raw)
      expect(await positions(page), width + ' at ' + raw).toEqual(baseline)
    }
    await expect(rank).toContainText('2 of 3')
    const slider = page.getByRole('slider', { name: 'Adjust offer price' })
    const rect = (await slider.boundingBox())!
    const x = rect.x + rect.width / 2
    const y = rect.y + rect.height * 0.8
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + rect.width * 0.4, y, { steps: 5 })
    await page.mouse.up()
    await expect(rank).toContainText('1 of 3')
    expect(await positions(page), width + ' after drag').toEqual(baseline)
  }
  await page.getByRole('button', { name: /Compare against Arla Skyr Natur/ }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.slab')).toContainText('Arla Skyr Natur')
})

test('nutrition retains zero, upper bounds and entered product details', async ({ page }) => {
  await saveSample(page)
  await click(page, 'Edit label')
  await page.getByLabel('Salt (g)', { exact: true }).fill('<0.01')
  await page.getByLabel('Fiber (g)', { exact: true }).fill('0')
  await page.getByLabel('Notes', { exact: true }).fill('Sold chilled')
  await click(page, 'Save details')
  await click(page, 'Nutrition & sources')
  const facts = page.getByRole('dialog')
  await expect(facts.locator('dl > div').filter({ hasText: 'Salt' })).toContainText('<0.01 g')
  await expect(facts.locator('dl > div').filter({ hasText: 'Fiber' })).toContainText('0 g')
  await expect(facts.getByText('Sold chilled')).toBeVisible()
  await expect(facts.getByText('Barcode', { exact: true })).toHaveCount(0)
  await expect(facts.getByText('Retailer', { exact: true })).toHaveCount(0)
})

test('two sizes with the same name identify the comparison pack on the dial and in Rankings', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 })
  await saveSample(page)
  await click(page, 'Add product')
  await click(page, 'Scan barcode')
  await page.getByRole('button', { name: /Copy .*size/ }).click()
  await page.getByLabel('Usable grams').fill('900')
  await price(page).fill('2.20')
  await click(page, 'Save product')
  await expect(page.locator('.price-caption')).toHaveText('Saved')
  await expect(page.locator('.ranked, .scoreboard')).toHaveCount(0)
  await expect(page.locator('.against small')).toHaveCount(0)
  const reference = page.locator('.slab')
  await expect(reference).toContainText('450 g')
  await expect(reference).toHaveAccessibleName(/450 g/)
  await expect(reference).toContainText('Arla Skyr Natur')
  expect(await reference.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)

  await enterPack(page, 'Speisequark')
  await click(page, 'My Products')
  await page.locator('.product-row').filter({ hasText: '900 g' }).locator('.item').click()
  await page.getByRole('button', { name: /Compare against .*450 g/ }).click()
  await expect(page.locator('.rank-pair')).toHaveAccessibleName(
    /Arla Skyr Natur 900 g versus Arla Skyr Natur 450 g/,
  )
})
