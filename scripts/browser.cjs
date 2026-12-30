const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const base = 'http://localhost:' + (process.env.PORT || 8041) + '/'
const snap = async (page, name) =>
  page.screenshot({ path: 'evidence/' + name + '.png', fullPage: !name.startsWith('mobile') })
async function main() {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--no-first-run', '--disable-background-networking'],
  })
  try {
    for (const width of [1440, 390]) {
      const context = await browser.newContext({
        viewport: { width, height: width > 700 ? 900 : 844 },
        isMobile: width < 700,
        hasTouch: width < 700,
        permissions: ['clipboard-write', 'clipboard-read'],
      })
      await context.addInitScript(() =>
        Object.defineProperty(navigator, 'clipboard', {
          value: { writeText: async (t) => (window.testCopy = t) },
        }),
      )
      const page = await context.newPage()
      page.setDefaultTimeout(12000)
      const errors = []
      page.on('pageerror', (e) => {
        errors.push(e.message)
        console.error(e.message)
      })
      page.on('console', (e) => {
        if (e.type() === 'error') console.log(e.text().slice(0, 100))
      })
      await page.goto(base + 'view/sea#quote', { waitUntil: 'networkidle' })
      const name = width > 700 ? 'desktop' : 'mobile'
      if ((await page.locator('.mode').innerText()) !== '离线规则') {
        await page.locator('.mode').click()
        await page.locator('.dialog .choice').first().click()
      }
      await snap(page, name)
      console.log(name, width)
      assert.equal(await page.locator('.portion').count(), 4)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      if (process.argv.includes('--snapshot')) continue
      await require('./flow.cjs')(page, name, snap)
      assert.deepEqual(errors, [])
      await context.close()
    }
  } finally {
    await browser.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
