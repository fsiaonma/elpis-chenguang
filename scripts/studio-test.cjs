const assert = require('node:assert/strict')
const fs = require('node:fs')
const { chromium } = require('playwright-core')
const base = 'http://localhost:' + (process.env.PORT || 8041) + '/'
async function main() {
  const b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--disable-background-networking'],
  })
  try {
    for (const width of [1440, 390]) {
      const context = await b.newContext({
        viewport: { width, height: width === 390 ? 844 : 960 },
        isMobile: width === 390,
        hasTouch: width === 390,
        acceptDownloads: true,
      })
      await context.addInitScript(() =>
        Object.defineProperty(navigator, 'clipboard', {
          value: { writeText: async (t) => (window.testCopy = t) },
        }),
      )
      const page = await context.newPage()
      page.setDefaultTimeout(30000)
      const el = (s) => page.locator(s),
        errors = []
      page.on('pageerror', (e) => {
        console.error(e.message)
        errors.push(e.message)
      })
      const snap = async (name) => {
        await page.waitForTimeout(250)
        await page.screenshot({ path: 'evidence/v03/' + name + width + '.png', fullPage: width > 500 })
        assert.ok(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          name + ' overflow',
        )
      }
      const tab = async (i) => {
        await el('.sf-sections button').nth(i).click()
        await page.waitForTimeout(150)
      }
      const ready = async () => {
        await el('.sf-preview canvas[data-ready=true]').waitFor()
        await el('.sf-preview .sf-btn:enabled').waitFor()
      }
      const start = Date.now()
      await page.goto(base, { waitUntil: 'networkidle' })
      await el('.sf-gallery canvas[data-ready=true]').first().waitFor()
      await snap('home')
      await el('.sf-compose textarea').fill(
        '帮我做一个中秋节送礼套餐，要有干贝，售价299元，做一套朋友圈推广素材',
      )
      await el('.sf-compose .sf-btn').click()
      await ready()
      await snap('studio')
      assert.equal(await el('.sf-styles canvas').count(), 6)
      const titles = await el('.sf-copy').inputValue()
      assert.match(titles, /299/)
      assert.doesNotMatch(titles, /利润|成本|进价|供应商|佣金|GB-01/)
      for (let i = 0; i < 6; i++) {
        await el('.sf-styles button').nth(i).click()
        await ready()
        const file = page.waitForEvent('download')
        await el('.sf-preview .sf-btn').click()
        const down = await file
        const bytes = fs.readFileSync(await down.path())
        assert.equal(bytes.readUInt32BE(16), 1200)
        assert.equal(bytes.readUInt32BE(20), 1600)
        if (width === 1440) fs.writeFileSync('promo/poster-' + (i + 1) + '.png', bytes)
        if (i === 0) console.log('first export', width, ((Date.now() - start) / 1000).toFixed(2), 's')
        await page.waitForTimeout(130)
      }
      await el('.sf-rule .text').last().click()
      assert.equal(await page.evaluate(() => window.testCopy), titles)
      await el('.sf-rule').last().getByText('微信群话术').click()
      await el('.sf-rule .text').last().click()
      const group = await page.evaluate(() => window.testCopy)
      assert.match(group, /299/)
      assert.notEqual(group, titles)
      if (width === 1440)
        fs.writeFileSync('promo/分享文案.txt', '朋友圈\n\n' + titles + '\n\n微信群\n\n' + group + '\n')
      await el('.sf-price input').first().fill('259')
      assert.ok(await el('.sf-preview .sf-btn').isDisabled())
      await el('.sf-price button').click()
      await ready()
      assert.match(await el('.sf-copy').inputValue(), /259/)
      await el('.sf-titlefield').fill('海味送家人')
      assert.match(await el('.sf-copy').inputValue(), /海味送家人/)
      await tab(4)
      await el('.sf-profile .sf-plain').first().click()
      await el('.sf-profile input[type=text]').first().fill('海风小铺')
      await el('.sf-profile input[type=text]').last().fill('私信小海')
      await el('.sf-profile input[type=file]').setInputFiles('app/public/studio/gift.png')
      await el('.sf-profile img').waitFor()
      await el('.sf-profile input[type=checkbox]').check()
      await el('.sf-profile form .sf-btn').click()
      await el('.sf-profile h3')
        .getByText('海风小铺')
        .or(el('.sf-profile h3').filter({ hasText: '海风小铺' }))
        .first()
        .waitFor({ timeout: 1500 })
      await tab(1)
      await el('.sf-product-img input').first().setInputFiles('app/public/studio/gift.png')
      await el('.sf-product-img span')
        .first()
        .getByText('本机照片')
        .or(el('.sf-product-img span').first().filter({ hasText: '本机照片' }))
        .first()
        .waitFor()
      await snap('goods')
      await el('.sf-goods .text')
        .getByText('做推广')
        .or(el('.sf-goods .text').filter({ hasText: '做推广' }))
        .first()
        .click()
      await el('.sf-composer-panel .sf-btn').click()
      await ready()
      assert.match(await el('.sf-preview small').innerText(), /本机照片/)
      await el('.sf-preview .sf-plain').click()
      await tab(4)
      assert.ok((await el('.sf-gallery article').count()) >= 2)
      await page.waitForTimeout(350)
      await page.evaluate(() => sessionStorage.clear())
      await page.reload({ waitUntil: 'networkidle' })
      assert.equal(await el('.sf-profile h3').innerText(), '海风小铺')
      await snap('shop')
      await el('.sf-gallery article>button').first().click()
      await ready()
      assert.match(await el('.sf-preview small').innerText(), /本机照片/)
      await tab(3)
      await el('.preview .text').click()
      await ready()
      assert.match(await el('.sf-copy').inputValue(), /299/)
      await el('.sf-heading').first().getByText('新建推广').click()
      await el('.sf-composer-panel textarea').fill('要干贝，1元一盒')
      await el('.sf-composer-panel .sf-btn').click()
      await el('.sf-warning').first().waitFor()
      assert.equal(await el('.sf-preview').count(), 0)
      await tab(4)
      await el('.sf-gallery article [aria-label="删除作品"]').first().click()
      await el('.dialog .sf-btn').click()
      await el('.dialog').waitFor({ state: 'hidden' })
      await el('.sf-note button').click()
      await Promise.all([page.waitForEvent('load'), el('.dialog .sf-btn').click()])
      await el('.sf-profile h3').waitFor()
      assert.equal(await el('.sf-profile h3').innerText(), '设置你的店铺')
      assert.equal(await el('.sf-gallery article').count(), 0)
      assert.deepEqual(errors, [])
      console.log(
        'PASS studio',
        width,
        '6 PNG exports, copy, repricing, store, upload, IDB recovery, reuse, quote, infeasible',
      )
      await context.close()
    }
  } finally {
    await b.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
