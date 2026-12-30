const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const base = process.env.PAGES_URL || 'http://127.0.0.1:9086/'
async function verify() {
  const b = await chromium.launch({ channel: 'chrome', headless: true })
  const errors = []
  try {
    for (const width of [1440, 390, 320, 768, 1024]) {
      const p = await b.newPage({
        viewport: { width, height: width === 320 ? 650 : width === 390 ? 844 : 900 },
        isMobile: width < 720,
        hasTouch: width < 720,
        reducedMotion: 'reduce',
        permissions: ['clipboard-read', 'clipboard-write'],
      })
      const q = (s) => p.locator(s).first()
      p.setDefaultTimeout(12000)
      p.on('pageerror', (e) => errors.push(e.message))
      p.on('response', (r) => {
        if (r.status() >= 400) errors.push([r.status(), r.url()])
      })
      async function check(label) {
        await p.evaluate(async () => {
          await document.fonts.ready
          await Promise.all(
            Array.from(document.images)
              .filter((i) => i.loading !== 'lazy')
              .map((i) => i.decode()),
          )
        })
        const dims = await p.evaluate(() => [innerWidth, document.documentElement.scrollWidth])
        assert.ok(dims[1] <= width + 1, label + width + ' out of bounds ' + dims)
        const bar = await p.evaluate(() => {
          const rect = (selector) => document.querySelector(selector).getBoundingClientRect()
          return rect('header .brand').right <= rect('.tools').left && rect('.tools').right <= innerWidth
        })
        assert.ok(bar, label + width + ' header overlap')
        if (process.env.SHOTS)
          await p.screenshot({
            path: process.env.SHOTS + '/' + label + width + '.png',
            animations: 'disabled',
          })
      }
      await p.addInitScript(() => localStorage.setItem('cg-site-lang', 'en'))
      await p.goto(base, { waitUntil: 'domcontentloaded' })
      await check('home')
      assert.equal(await q('html').getAttribute('lang'), 'zh-CN')
      assert.match(await q('h1').innerText(), /呈光 AI\s*一张商品照，生成\s*海报和朋友圈文案/)
      assert.match(await q('.bar .brand').innerText(), /呈光 AI/)
      assert.match(
        await q('.start').getAttribute('href'),
        /^https:\/\/seaflow-h5\.active-moth-0679\.chatgpt\.site\/$/,
      )
      await q('[data-show="1"]').click()
      assert.match(await q('#poster').getAttribute('src'), /croissant/)
      await q('#lang').click()
      await check('en')
      assert.equal(new URL(p.url()).searchParams.get('lang'), 'en')
      assert.match(await q('h1').innerText(), /Chenguang AI[\s\S]*poster and caption/)
      assert.match(await q('nav a').getAttribute('href'), /lang=en#guide/)
      assert.match(await q('#example-link').getAttribute('href'), /item=croissant&lang=en/)
      await q('#lang').click()
      await q('[data-step="2"]').click()
      assert.match(await q('#screen').getAttribute('src'), /save.png/)
      await q('summary').click()
      assert.equal(await q('details').getAttribute('open'), '')
      await q('#example-link').click()
      await q('#demo-title').waitFor()
      await check('demo')
      assert.match(await q('#demo-title').innerText(), /可颂/)
      await q('[data-mode=before]').click()
      assert.match(await q('#poster').getAttribute('src'), /croissant.jpg/)
      await q('[data-mode=after]').click()
      await q('#caption').fill('一杯咖啡，配一只可颂。')
      await q('[data-show="2"]').click()
      assert.match(await q('#caption').inputValue(), /手袋/)
      await q('[data-show="1"]').click()
      assert.equal(await q('#caption').inputValue(), '一杯咖啡，配一只可颂。')
      await q('[data-copy]').click()
      await q('#status').waitFor()
      assert.equal(await p.evaluate(() => navigator.clipboard.readText()), '一杯咖啡，配一只可颂。')
      await q('#reset').click()
      assert.match(await q('#caption').inputValue(), /酥皮/)
      if (width === 390) {
        const wait = p.waitForEvent('download')
        await q('#save').click()
        const file = await wait
        assert.equal(file.suggestedFilename(), 'chenguang-croissant.png')
        const buf = fs.readFileSync(await file.path())
        assert.deepEqual([buf.readUInt32BE(16), buf.readUInt32BE(20)], [1200, 1600])
      }
      await q('#lang').click()
      await check('demo-en')
      await q('.back').click()
      await q('#source').waitFor()
      assert.equal(await q('html').getAttribute('lang'), 'en')
      await q('#lang').click()
      assert.equal(new URL(p.url()).searchParams.has('lang'), false)
      await p.reload()
      assert.equal(await q('html').getAttribute('lang'), 'zh-CN')
      console.log('PASS', width)
      await p.close()
    }
    assert.deepEqual(errors, [])
  } finally {
    await b.close()
  }
}
verify().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
