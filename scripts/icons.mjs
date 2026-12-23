import { readFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

// Use the same vector artwork at every size. Platform masks supply their own corners.
const svg = await readFile(new URL('../public/mark.svg', import.meta.url), 'utf8')
const browser = await chromium.launch()
try {
  for (const [file, size] of [
    ['icon-192', 192],
    ['icon-512', 512],
    ['apple-touch-icon', 180],
    ['maskable', 512],
  ]) {
    const page = await browser.newPage({ viewport: { width: size, height: size } })
    await page.setContent('<style>body{margin:0}svg{display:block;width:100%;height:auto}</style>' + svg)
    if (!file.startsWith('icon-')) await page.locator('rect').evaluate((el) => el.removeAttribute('rx'))
    if (file === 'maskable') {
      await page
        .locator('#scale')
        .evaluate((el) => el.setAttribute('transform', 'translate(6.4 6.4) scale(.8)'))
    }
    await page.screenshot({ path: 'public/' + file + '.png', omitBackground: true })
    await page.close()
  }
} finally {
  await browser.close()
}
