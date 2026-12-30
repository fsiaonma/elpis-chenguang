// Run the same interaction on the phone build and a Pages build served under a subpath.
const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const base = process.env.PAGES_URL || 'http://127.0.0.1:9086/'
const phone = process.env.PHONE_URL || 'http://127.0.0.1:9041/'
async function samples(browser, url, lang) {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  p.setDefaultTimeout(12000)
  try {
    await p.goto(url + '?lang=' + lang)
    const result = []
    for (let i = 0; i < 3; i++) {
      await p.locator('.front .concealed').waitFor()
      await p.locator('.folio-index button').nth(i).click()
      await p.locator('.front').click()
      await p.locator('.ai-post:enabled').waitFor()
      await p.locator('.sea-looks summary').click()
      await p.waitForFunction(
        () => document.querySelectorAll('.ai-picker canvas[data-ready=true]').length === 6,
      )
      const snapshot = await p.evaluate(async () => {
        const canvases = document.querySelectorAll('.ai-art canvas')
        return {
          text: document.querySelector('.ai-copy').value,
          selected: document.querySelector('.sea-looks small').textContent,
          images: await Promise.all(
            [...canvases].map(async (c) => {
              const bytes = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
              return [c.width, c.height, ...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
            }),
          ),
        }
      })
      assert.equal(snapshot.images.length, 7)
      result.push(snapshot)
      await p.locator('.sea-back').click()
    }
    return result
  } finally {
    await p.close()
  }
}
async function main() {
  const b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--disable-accelerated-2d-canvas'],
  })
  try {
    for (const lang of ['zh', 'en']) {
      const local = await samples(b, phone, lang)
      const demo = await samples(b, new URL('demo/', base).href, lang)
      for (let i = 0; i < demo.length; i++) {
        assert.equal(demo[i].text, local[i].text)
        assert.equal(demo[i].selected, local[i].selected)
        assert.deepEqual(demo[i].images, local[i].images, lang + ' sample ' + i + ' canvas mismatch')
      }
      console.log('PASS', lang, '3 captions, selected layouts, 3 full posters and 18 previews')
    }
  } finally {
    await b.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
