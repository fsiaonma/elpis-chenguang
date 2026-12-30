const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const live = process.env.SF_LIVE === '1',
  base = live ? 'https://seaflow-h5.active-moth-0679.chatgpt.site/' : 'http://127.0.0.1:9041/'
const dir = 'evidence/v12/' + (live ? 'live-' : '')
fs.mkdirSync('evidence/v12', { recursive: true })
async function run() {
  const b = await chromium.launch({ channel: 'chrome', headless: true })
  const errors = []
  try {
    await Promise.all(
      [
        [1440, 900],
        [390, 844],
        [320, 568],
        [768, 1024],
      ].map(async ([width, height]) => {
        const phone = width < 800
        const p = await b.newPage({
          viewport: { width, height },
          isMobile: phone,
          hasTouch: phone,
          ...(phone
            ? { userAgent: 'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Mobile MicroMessenger/8.0.51' }
            : {}),
        })
        p.setDefaultTimeout(live ? 28000 : 8000)
        p.on('pageerror', (e) => errors.push([width, e.message]))
        p.on('response', (r) => {
          if (r.status() >= 400) errors.push([width, r.status(), new URL(r.url()).pathname])
        })
        const click = (sel) => p.locator(sel).first().click()
        const shot = async (name) => {
          await p.evaluate(() => window.scrollTo(0, 0))
          await p.waitForTimeout(200)
          await p.screenshot({ path: dir + name + width + '.png' })
          const d = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)
          if (d > 1) errors.push([name, width, 'overflow', d])
        }
        const end = async () => {
          await p.locator('.ai-post:enabled').waitFor()
          const copy = await p.locator('.ai-copy').inputValue()
          assert(copy.length > 10)
          assert.doesNotMatch(copy, /海\s*味/)
        }
        await p.goto(base + '?qa=1', { waitUntil: 'networkidle' })
        await p.locator('.sea-box').waitFor()
        assert.equal((await p.locator('.sea-stage h1').textContent()).trim(), '把商品照变成海报')
        assert.match(await p.title(), /^呈光 AI/)
        assert.deepEqual(
          await p
            .locator('.ai-demo')
            .allTextContents()
            .then((a) => a.map((s) => s.trim())),
          ['郁金香', '可颂', '手袋'],
        )
        await shot('home')
        assert.equal(await p.locator('.sf-sections').count(), 0)
        const box = await p.locator('.sea-box').boundingBox()
        assert(box.y + box.height < height)
        if (width === 320) {
          await click('.brief-line button')
          await p.fill('.sea-box textarea', '未知商品')
          await p.keyboard.press('Enter')
          await p.locator('.sea-hint').waitFor()
          await p.fill('.sea-box textarea', '')
        }
        await click('.sea-more')
        await shot('menu')
        await click('.sea-more')
        if (width === 390) {
          await click('.brief-line button')
          await p.locator('.sea-box textarea').fill('手袋 送礼灵感')
          await p.keyboard.press('Enter')
        } else await click('.ai-demo')
        await end()
        if (width === 390) {
          assert.match(await p.locator('.ai-content small').first().innerText(), /送礼灵感/)
          assert.match(await p.locator('.ai-copy').inputValue(), /手袋/)
        }
        await shot('result')
        await click('.ai-post')
        await p.locator('.ai-zoom img').waitFor()
        await shot('export')
        await click('.ai-zoom button')
        await click('.sea-looks summary')
        for (let i = 0; i < 6; i++) {
          await p.locator('.ai-picker button').nth(i).click()
          await end()
          assert.equal(await p.locator('.ai-picker button').nth(i).getAttribute('aria-pressed'), 'true')
        }
        await click('.ai-rewrite')
        await end()
        await click('.sea-back')
        await p.locator('input[aria-label="从相册选"]').setInputFiles('.cache/v06/client/sample.jpg')
        if ((await p.locator('html').getAttribute('data-cloud')) === 'on') {
          await p.locator('.ai-local').waitFor()
          await shot('permit')
          await click('.ai-local')
        }
        await p.locator('.ai-name').waitFor()
        await shot('check')
        assert.equal(await p.locator('.ai-name').inputValue(), '干贝')
        await click('.ai-form .sea-adjust summary')
        await p.fill('.ai-price', '68')
        await p.fill('.ai-spec', '100 克')
        await click('.archive-choice input')
        await click('.ai-create')
        await end()
        await p.locator('.save-tip').filter({ hasText: '已存' }).waitFor()
        await shot('real')
        await click('.sea-history')
        await p.locator('.work-list article').first().waitFor()
        await shot('history')
        await click('.sea-back')
        await shot('repeat')
        await click('.daily-make')
        await end()
        await p.locator('.save-tip').filter({ hasText: '已保存' }).waitFor()
        for (const [i, page] of ['shop', 'goods', 'studio', 'quote'].entries()) {
          await click('.sea-more')
          await click('#sea-tools>button:nth-child(' + (i + 1) + ')')
          assert(p.url().endsWith('#' + page))
          await shot(page)
        }
        await p.close()
        console.log('ok', width)
      }),
    )
    assert.deepEqual(errors, [])
  } finally {
    console.log(errors)
    await b.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
