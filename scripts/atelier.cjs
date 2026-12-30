const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const live = process.env.SF_LIVE === '1'
const base = live ? 'https://seaflow-h5.active-moth-0679.chatgpt.site/' : 'http://127.0.0.1:9041/'
const prefix = 'evidence/atelier/' + (live ? 'web-' : 'local-')
require('node:fs').mkdirSync('evidence/atelier', { recursive: true })
async function check(browser, width, height) {
  const mobile = width < 871
  const page = await browser.newPage({
    viewport: { width, height },
    isMobile: mobile,
    hasTouch: mobile,
    reducedMotion: width === 320 ? 'reduce' : 'no-preference',
  })
  page.setDefaultTimeout(live ? 25000 : 6500)
  const errors = [],
    calls = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (/\/api\/(look|copy)/.test(r.url())) calls.push(r.url())
  })
  await page.goto(base + '?qa=1', { waitUntil: 'networkidle' })
  const q = (s) => page.locator(s)
  const shot = async (key) =>
    page.screenshot({ path: prefix + width + '-' + key + '.png', animations: 'disabled' })
  await q('.front canvas').waitFor()
  const names = ['郁金香', '可颂', '手袋']
  assert.equal(await q('.covers .concealed').count(), 3)
  assert.equal(await q('#brief').isVisible(), false)
  assert.equal(await q('.photo-actions label:visible').count(), mobile ? 2 : 1)
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  const box = await q('.photo-actions').boundingBox()
  assert.ok(box.y + box.height <= height, 'CTA below fold ' + width + 'x' + height)
  await shot('first')
  if (width === 390) {
    const cards = q('.covers')
    await cards.dispatchEvent('touchstart', { touches: [{ identifier: 11, clientX: 232, clientY: 265 }] })
    await cards.dispatchEvent('touchend', { changedTouches: [{ identifier: 11, clientX: 92, clientY: 261 }] })
    assert.match(await q('.front').getAttribute('aria-label'), /可颂/)
    await shot('swipe')
  }
  await q('.folio-index button').nth(1).click()
  await q('.folio-index button').nth(1).press('ArrowRight')
  assert.equal(await q('.front').getAttribute('aria-label'), '体验手袋海报')
  await shot('bag')
  if (width === 1440 || width === 390) {
    await q('.brief-line button').click()
    await q('#brief textarea').fill('送礼')
    await q('.brief-line button').click()
    await q(mobile ? '.sample-link' : '.try-once').click()
    await q('.ai-post:enabled').waitFor()
    assert.match(await q('.ai-copy').inputValue(), /手袋/)
    assert.match(await q('.ai-content small').first().innerText(), /送礼/)
    await q('.sea-back').click()
    await q('.front canvas').waitFor()
    const deck = await q('.covers').boundingBox()
    await page.mouse.click(deck.x + deck.width * 0.87, deck.y + deck.height * 0.51)
    assert.equal(await q('.front').getAttribute('aria-label'), '体验可颂海报')
    await q('.front').click()
    await q('.ai-post:enabled').waitFor()
    assert.match(await q('.ai-copy').inputValue(), /可颂/)
    await q('.ai-preview').click()
    await q('.ai-zoom img').waitFor()
    assert.deepEqual(
      await q('.ai-zoom img').evaluate((img) => [img.naturalWidth, img.naturalHeight]),
      [1200, 1600],
    )
    await shot('export')
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(calls, [])
  console.log('PASS', width, height)
  await page.close()
}
;(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    for (const dims of [
      [390, 844],
      [1440, 900],
      [320, 568],
      [375, 667],
      [844, 390],
      [430, 740],
      [768, 1024],
      [1024, 768],
    ])
      await check(b, ...dims)
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
