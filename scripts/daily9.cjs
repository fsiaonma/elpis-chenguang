const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const base = process.env.TRIAL_URL || 'http://127.0.0.1:9041/'
const live = base.startsWith('https')
assert.ok(['http://127.0.0.1:9041/', 'https://seaflow-h5.active-moth-0679.chatgpt.site/'].includes(base))
const dir = 'evidence/v09/' + (live ? 'web-' : 'local-')
async function run() {
  const b = await chromium.launch({ headless: true, channel: 'chrome' })
  try {
    for (const w of live ? [390] : [390, 320, 1280]) {
      const p = await b.newPage({
        viewport: { width: w, height: w === 320 ? 680 : 862 },
        isMobile: w < 500,
        hasTouch: w < 500,
      })
      p.setDefaultTimeout(live ? 20000 : 7000)
      const errors = [],
        events = []
      p.on('pageerror', (e) => errors.push(e.message.slice(0, 90)))
      p.on('request', (r) => {
        if (!r.url().startsWith('http') || r.url().includes('/cdn-cgi/')) return
        if (!r.url().startsWith(base)) errors.push('external')
        if (r.method() !== 'GET') {
          if (!r.url().endsWith('/api/journey')) errors.push(new URL(r.url()).pathname)
          const data = JSON.parse(r.postData())
          if (data.qa !== 1 || Object.keys(data).length !== 6 || /image|海味|私信|测试|贝/.test(r.postData()))
            errors.push('privacy')
          events.push(data)
        }
      })
      await p.addInitScript(() =>
        Object.defineProperty(navigator, 'clipboard', {
          value: { writeText: async (t) => (window.lastCopy = t) },
        }),
      )
      const q = (s) => p.locator(s),
        click = (s) => q(s).first().click(),
        tab = async (i) => {
          if (!i) return click('.sea-back')
          await click('.sea-more')
          await click('#sea-tools>button:nth-child(' + (i === 4 ? 1 : 2) + ')')
        }
      const snap = async (n) => {
        await p.waitForTimeout(240)
        await p.screenshot({ path: dir + n + '-' + w + '.png' })
        assert.ok(
          await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
          n + ' overflow',
        )
      }
      const profile = async (name, contact) => {
        await click('.sf-profile .sf-plain')
        await q('.sf-profile input[type=text]').first().fill(name)
        await q('.sf-profile input[type=text]').last().fill(contact)
        await q('.pref button').nth(2).click()
        await click('.sf-profile .sf-btn')
        await q('.sf-profile h3').filter({ hasText: name }).waitFor()
      }
      const make = async () => {
        await click('.daily-make')
        await q('.save-tip').filter({ hasText: '已保存到历史' }).waitFor()
        await q('.ai-export:enabled').waitFor()
        return await q('.ai-copy').inputValue()
      }
      const select = async (index) => {
        await click('.shelf .sf-btn')
        await q('.sea-box input')
          .last()
          .setInputFiles('.cache/learn/test-' + index + '.png')
        await q('.ai-local,.ai-name').first().waitFor()
        if (await q('.ai-local').isVisible()) await click('.ai-local')
        await q('.ai-name').waitFor()
        await click('.ai-form .sea-adjust summary')
        assert.equal(await q('.ai-voices .chosen').innerText(), '好物推荐')
      }
      await p.goto(base + '?qa=1&via=chat', { waitUntil: 'networkidle' })
      await tab(4)
      await profile('东湾海味测试铺', '私信问小渔')
      await tab(1)
      await select(0)
      await q('.ai-price').fill('89.50')
      await q('.ai-spec').fill('每袋 100 克')
      await click('.ai-create')
      await click('.ai-buttons .sf-plain:enabled')
      await q('.save-tip').filter({ hasText: '商品和海报已存' }).waitFor()
      const first = await q('.ai-copy').inputValue()
      const original = await q('.ai-preview canvas').evaluate((c) => c.toDataURL())
      await tab(0)
      await p.reload({ waitUntil: 'networkidle' })
      await q('.daily-make span').waitFor()
      assert.equal(await q('.daily-make span').innerText(), '干贝')
      await snap('first')
      await tab(1)
      await select(1)
      await q('.ai-name').fill('鱿鱼干')
      await q('.ai-spec').fill('半斤装')
      await click('.keep-product')
      await q('.keep-product').filter({ hasText: '更新我的商品' }).waitFor()
      await tab(1)
      await snap('products')
      assert.equal(await q('.shelf-grid article').count(), 2)
      await q('.shelf input[aria-label="搜索我的商品"]').fill('100')
      assert.equal(await q('.shelf-grid article').count(), 1)
      await click('.shelf-buttons button')
      await q('.edit-price').fill('-1')
      await click('.shelf form .sf-btn')
      await q('.shelf form [role=alert]').waitFor()
      await q('.edit-price').fill('92')
      await snap('edit')
      await click('.shelf form .sf-btn')
      await q('.shelf-grid p').filter({ hasText: '92' }).waitFor()
      await tab(4)
      await profile('南湾海味测试铺', '私信小海')
      await tab(0)
      assert.equal(await q('.daily-make span').innerText(), '鱿鱼干')
      await click('.sea-daily button:last-child')
      await snap('daily')
      assert.equal(events.length, 0)
      if (w === 390) {
        await click('.sea-more')
        await click('#sea-tools summary')
        await click('.trial-toggle')
        await click('.sea-more')
      }
      const second = await make()
      assert.notEqual(second, first)
      await snap('new')
      await click('.ai-post')
      await q('.ai-zoom img').waitFor()
      assert.deepEqual(
        await q('.ai-zoom img').evaluate(async (i) => {
          await i.decode()
          return [i.naturalWidth, i.naturalHeight]
        }),
        [1200, 1600],
      )
      const copied = await p.evaluate(() => window.lastCopy)
      assert.ok(copied.includes('¥92') && copied.includes('南湾海味测试铺') && !copied.includes('东湾'))
      await click('.ai-zoom button')
      await click('.sea-history')
      await click('.fav-work')
      await q('.fav-work[aria-pressed=true]').waitFor()
      await p.reload({ waitUntil: 'networkidle' })
      await q('.fav-work[aria-pressed=true]').waitFor()
      await snap('history')
      assert.equal(await q('.work-list article').count(), 2)
      await click('.history-tools>button')
      assert.equal(await q('.work-list article').count(), 1)
      await click('.history-tools>button')
      await q('.history-tools input').fill('找不到')
      await q('.empty-hits').waitFor()
      await q('.history-tools input').fill('干贝')
      await q('.work-list article').last().locator('button').first().click()
      await q('.ai-export:enabled').waitFor()
      assert.equal(await q('.ai-copy').inputValue(), first)
      const restored = await q('.ai-preview canvas').evaluate((c) => c.toDataURL())
      const sharp = require('sharp')
      const pixels = async (s) =>
        sharp(Buffer.from(s.split(',')[1], 'base64'))
          .raw()
          .toBuffer()
      const [a, z] = await Promise.all([pixels(original), pixels(restored)])
      assert.equal(a.length, z.length)
      let changed = 0,
        peak = 0
      for (let i = 0; i < a.length; i++) {
        const d = Math.abs(a[i] - z[i])
        if (d > 0) changed++
        peak = Math.max(peak, d)
      }
      console.log('snapshot delta', changed, 'of', a.length, 'peak', peak)
      if (changed > 0) {
        for (const [tag, s] of [
          ['saved', original],
          ['reopened', restored],
        ])
          require('node:fs').writeFileSync(
            '.cache/compare-' + tag + w + '.png',
            Buffer.from(s.split(',')[1], 'base64'),
          )
      }
      assert.ok(peak <= 2 || changed < 100, 'historical poster changed')
      await click('.ai-copy-btn')
      assert.match(await p.evaluate(() => window.lastCopy), /89.5[\s\S]*东湾/)
      await click('.from-archive button')
      await q('.save-tip').filter({ hasText: '已保存到历史' }).waitFor()
      const third = await q('.ai-copy').inputValue()
      assert.notEqual(third, first)
      assert.notEqual(third, second)
      assert.match(await q('.ai-info').innerText(), /92/)
      await click('.sea-history')
      assert.equal(await q('.work-list article').count(), 3)
      await click('[aria-label="删除作品"]')
      await click('.dialog .sf-btn')
      await q('.dialog').waitFor({ state: 'hidden' })
      assert.equal(await q('.work-list article').count(), 2)
      await tab(1)
      await click('.shelf-buttons button')
      await click('.danger')
      await click('.erase')
      await q('.shelf .dialog').waitFor({ state: 'hidden' })
      assert.equal(await q('.shelf-grid article').count(), 1)
      await click('.sea-history')
      assert.equal(await q('.work-list article').count(), 2)
      if (w === 390) {
        assert.deepEqual(
          events.filter((e) => e.kind === 'reuse').map((e) => e.step),
          [4, 5, 6, 4, 5],
        )
      } else assert.equal(events.length, 0)
      assert.deepEqual(errors, [])
      console.log(
        'PASS',
        w,
        'shop, photo, save, two products, search, price, daily copy, snapshot, remake, favorite, deletion, privacy',
      )
      await p.context().close()
    }
  } finally {
    await b.close()
  }
}
run().catch((e) => {
  console.error(
    e.message.slice(0, 320),
    e.stack.split('\n').filter((t) => t.includes('daily9.cjs')),
  )
  process.exitCode = 1
})
