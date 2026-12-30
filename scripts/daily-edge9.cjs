const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const base = 'http://127.0.0.1:9041/'
async function run() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    for (const allow of [true, false]) {
      const page = await browser.newPage({
        isMobile: true,
        hasTouch: true,
        viewport: { width: 375, height: 812 },
      })
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('request', (r) => {
        if (r.method() !== 'GET') errors.push('unexpected request')
      })
      page.setDefaultTimeout(12000)
      if (!allow)
        await page.addInitScript(() =>
          Object.defineProperty(window, 'indexedDB', {
            get() {
              throw Error('blocked')
            },
          }),
        )
      await page.goto(base, { waitUntil: 'networkidle' })
      const q = (s) => page.locator(s)
      await q('.sea-box input').last().setInputFiles('.cache/learn/test-0.png')
      await q('.ai-local,.ai-name').first().waitFor()
      if (await q('.ai-local').isVisible()) await q('.ai-local').click()
      await q('.ai-name').fill('干贝')
      await q('.archive-choice input').check()
      await q('.ai-create').click()
      await q('.save-tip')
        .filter({ hasText: allow ? '商品和海报已存' : '未能存入本机' })
        .waitFor()
      if (!allow) {
        await q('.ai-export').click()
        await q('.ai-zoom img').evaluate((i) => i.decode())
        assert.ok((await q('.ai-copy').inputValue()).includes('干贝'))
        console.log('PASS denied storage, explicit error, image and text remain available')
      } else {
        await page.evaluate(
          () =>
            new Promise((resolve, reject) => {
              const request = indexedDB.open('seaflow-local-v3', 1)
              request.onsuccess = () => {
                const db = request.result,
                  t = db.transaction('private', 'readwrite'),
                  s = t.objectStore('private'),
                  r = s.get('works')
                r.onsuccess = () => {
                  const item = r.result.items[0]
                  item.image = r.result.media[+item.image]
                  delete item.productId
                  delete item.shopSnapshot
                  delete item.capture.angle
                  item.draft.photoCard.edition = 6
                  s.put([item], 'works')
                  s.delete('products')
                }
                t.oncomplete = () => {
                  db.close()
                  resolve()
                }
                t.onabort = () => reject(t.error)
              }
            }),
        )
        await page.goto(base + '#history')
        await page.reload({ waitUntil: 'networkidle' })
        await q('.work-list article>button').first().click()
        await q('.sea-looks summary').filter({ hasText: '白瓷食集' }).waitFor()
        await q('.save-tip button').filter({ hasText: '加入我的商品' }).click()
        await q('.save-tip button').waitFor({ state: 'hidden' })
        await page.clock.setFixedTime(new Date(Date.now() + 86400000))
        await q('.sea-back').click()
        await q('.daily-make').filter({ hasText: '生成今日推广' }).waitFor()
        await q('.daily-make span').filter({ hasText: '干贝' }).waitFor()
        await page.waitForTimeout(300)
        await page.screenshot({ path: 'evidence/v09/local-next-day-375.png' })
        await q('.daily-make').click()
        await q('.save-tip').filter({ hasText: '已保存到历史海报' }).waitFor()
        await q('.save-tip button').click()
        await page.reload({ waitUntil: 'networkidle' })
        assert.equal(await q('.work-list article').count(), 2)
        await q('.sea-more').click()
        await q('#sea-tools>button').first().click()
        await q('.sf-note button').click()
        await Promise.all([page.waitForEvent('load'), q('.dialog .sf-btn').click()])
        await q('.sea-more').click()
        await q('#sea-tools>button').nth(1).click()
        await q('.shelf-empty').waitFor()
        await q('.sea-history').click()
        assert.equal(await q('.work-list article').count(), 0)
        console.log('PASS opt-in paired save, legacy upgrade, next day, history and clearing')
      }
      assert.deepEqual(errors, [])
      await page.context().close()
    }
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(
    e.message.slice(0, 280),
    e.stack.split('\n').filter((t) => t.includes('daily-edge9.cjs')),
  )
  process.exitCode = 1
})
