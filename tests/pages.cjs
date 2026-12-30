const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const base = new URL(process.env.PAGES_URL || 'http://127.0.0.1:9086/')
const demo = new URL('demo/', base)
async function verify() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  const failures = []
  try {
    for (const width of [390, 1440, 320, 768, 1024]) {
      const p = await browser.newPage({
        viewport: { width, height: width === 320 ? 650 : width === 390 ? 844 : 900 },
        isMobile: width < 720,
        hasTouch: width < 720,
        reducedMotion: 'reduce',
        permissions: ['clipboard-read', 'clipboard-write'],
      })
      const q = (s) => p.locator(s).first()
      const click = (s) => q(s).click()
      p.setDefaultTimeout(12000)
      p.on('pageerror', (e) => failures.push(e.message))
      p.on('response', (r) => {
        if (r.status() >= 400) failures.push([r.status(), r.url()])
      })
      await p.route('**/*', (route) => {
        const r = route.request()
        if (/^(blob:|data:)/.test(r.url())) return route.continue()
        if (!r.url().startsWith(base.href) || r.method() !== 'GET' || /\/(api|inference)\//.test(r.url())) {
          failures.push([r.method(), r.url()])
          return route.abort()
        }
        return route.continue()
      })
      async function check(label) {
        await p.evaluate(async () => {
          await document.fonts.ready
          await Promise.all(
            Array.from(document.images)
              .filter((img) => img.loading !== 'lazy')
              .map((img) => img.decode()),
          )
        })
        const sizes = await p.evaluate(() => [innerWidth, document.documentElement.scrollWidth])
        assert.ok(sizes[1] <= width + 1, label + ' overflow ' + sizes)
        assert.deepEqual(failures, [])
        if (process.env.SHOTS)
          await p.screenshot({
            path: process.env.SHOTS + '/' + label + width + '.png',
            animations: 'disabled',
          })
      }
      await p.addInitScript(() => localStorage.setItem('cg-site-lang', 'en'))
      await p.goto(base.href)
      await check('home')
      assert.equal(await q('html').getAttribute('lang'), 'zh-CN')
      assert.match(await q('h1').innerText(), /呈光 AI\s*一张商品照，生成\s*海报和朋友圈文案/)
      assert.equal(await q('.start').evaluate((a) => a.href), demo.href)
      await click('[data-show="1"]')
      await click('#lang')
      await check('en')
      assert.match(await q('h1').innerText(), /Chenguang AI/)
      assert.match(await q('#example-link').getAttribute('href'), /item=croissant&lang=en/)
      await click('#lang')
      await click('[data-step="2"]')
      assert.match(await q('#screen').getAttribute('src'), /save.png/)
      await click('summary')
      assert.equal(await q('details').getAttribute('open'), '')
      await click('#example-link')
      await q('.ai-post:enabled').waitFor()
      await check('example')
      assert.match(await q('.ai-copy').inputValue(), /酥皮/)
      await click('.sea-back')
      await q('.front .concealed').waitFor()
      await check('demo')
      assert.equal(await q('html').getAttribute('lang'), 'zh-CN')
      await click('#lang')
      await q('.front .concealed').waitFor()
      await check('demo-en')
      assert.match(await q('.studio-intro').innerText(), /Product photos/)
      await click('.folio-index button:nth-child(3)')
      await click('.front')
      await q('.ai-post:enabled').waitFor()
      await check('work-en')
      const copy = await q('.ai-copy').inputValue()
      assert.match(copy, /handbag/)
      await click('.ai-rewrite')
      await p.waitForFunction((before) => document.querySelector('.ai-copy')?.value !== before, copy)
      await click('.sea-looks summary')
      assert.equal(await p.locator('.ai-picker button').count(), 6)
      await click('.ai-picker button:nth-child(3)')
      await q('.ai-picker button:nth-child(3)[aria-pressed="true"]').waitFor()
      await q('.ai-copy').fill('A bag for the weekend.')
      await click('#lang')
      assert.equal(await q('.ai-copy').inputValue(), 'A bag for the weekend.')
      await click('.ai-post:enabled')
      await q('.ai-zoom img').waitFor()
      assert.match(await p.evaluate(() => navigator.clipboard.readText()), /A bag for the weekend/)
      if (width === 390) {
        const wait = p.waitForEvent('download')
        await click('.ai-zoom a')
        const file = await wait
        const buf = fs.readFileSync(await file.path())
        assert.deepEqual([buf.readUInt32BE(16), buf.readUInt32BE(20)], [1200, 1600])
      }
      await click('.ai-zoom button')
      await click('.ai-buttons button')
      await q('.save-tip button').waitFor()
      await click('.sea-history')
      await q('.work-list article').waitFor()
      await click('.fav-work')
      await q('.fav-work[aria-pressed=true]').waitFor()
      await p.reload()
      await q('.fav-work[aria-pressed=true]').waitFor()
      await click('.work-list article button')
      await q('.ai-post:enabled').waitFor()
      assert.equal(await q('.ai-copy').inputValue(), 'A bag for the weekend.')
      await click('.sea-back')
      if (width === 390 || width === 1440) {
        await q('.sea-box input').setInputFiles('docs/images/croissant.jpg')
        await q('.ai-name').waitFor()
        assert.equal(await q('.ai-name').inputValue(), '可颂')
        await q('.ai-name').fill('杏仁可颂')
        await q('.archive-choice input').check()
        await click('.ai-voices button:nth-child(2)')
        await click('.ai-create')
        await q('.ai-post:enabled').waitFor()
        await q('.save-tip button').waitFor()
        await click('.sea-back')
        await q('.daily-make').waitFor()
        await click('.daily-make')
        await q('.ai-post:enabled').waitFor()
        await click('.sea-more')
        await click('#sea-tools button')
        await q('.backup').waitFor()
        await click('.old-login')
        await q('.merchant-top').waitFor()
        assert.equal(await q('.cloud-warning').count(), 0)
        await click('.import-local')
        await click('.cloud-primary')
        await q('.sync-check').waitFor()
        await p.reload()
        await q('.sync-check').waitFor()
        assert.equal(await q('.cloud-warning').count(), 0)
        await check('account')
      }
      await click('#lang')
      await click('.demo-home')
      await p.waitForURL((url) => url.pathname === base.pathname && url.searchParams.get('lang') === 'en', {
        waitUntil: 'domcontentloaded',
      })
      await q('#source').waitFor()
      assert.equal(await q('html').getAttribute('lang'), 'en')
      assert.equal(await q('.start').innerText(), 'Live demo')
      await click('.start')
      await q('.front .concealed').waitFor()
      assert.equal(await q('html').getAttribute('lang'), 'en')
      await p.goto(demo.href)
      await q('.sea-stage').waitFor()
      assert.equal(await q('html').getAttribute('lang'), 'zh-CN')
      if (width === 390) {
        await q('.sea-box input').setInputFiles('docs/demo/chenguang.jpg')
        await q('.ai-name').waitFor()
        assert.equal(await q('.ai-name').inputValue(), '')
        assert.equal(await q('.ai-create').isDisabled(), true)
        await q('.ai-name').fill('设计服务')
        await click('.ai-create')
        await q('.ai-post:enabled').waitFor()
        await click('.sea-more')
        await click('#sea-tools button:nth-child(4)')
        await q('.customer').waitFor()
        await check('quote')
      }
      assert.deepEqual(failures, [])
      console.log('PASS', width)
      await p.close()
    }
  } finally {
    await browser.close()
  }
}
verify().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
