const { chromium } = require('playwright-core')
const fs = require('fs'),
  assert = require('node:assert/strict'),
  sharp = require('sharp')
const base = process.env.TRIAL_URL || 'http://127.0.0.1:9041/'
const deployed = base.startsWith('https')
const labels = ['干贝', '鱿鱼干', '海带干', '花胶', '虾皮', '紫菜']
async function run() {
  fs.mkdirSync('.cache/learn', { recursive: true })
  for (let i = 0; i < 6; i++)
    await sharp('mobile/ai/samples.png')
      .extract({ top: i * 256 + 3, left: 686, width: 335, height: 250 })
      .png()
      .toFile('.cache/learn/test-' + i + '.png')
  const b = await chromium.launch({
    headless: true,
    channel: 'chrome',
    args: ['--disable-background-networking'],
  })
  try {
    for (const width of deployed ? [390, 360] : [390, 360, 320, 430, 1440]) {
      const ctx = await b.newContext({
        acceptDownloads: true,
        viewport: { width, height: width === 320 ? 650 : 844 },
        hasTouch: width < 500,
        isMobile: width < 500,
        userAgent:
          width === 360
            ? 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/128.0 Mobile Safari/537.36 MicroMessenger/8.0.50'
            : 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 MicroMessenger/8.0.50',
      })
      await ctx.addInitScript(
        (w) =>
          Object.defineProperty(navigator, 'clipboard', {
            value: {
              writeText: async (text) => {
                if (w === 360) throw Error()
                window.testCopy = text
              },
            },
          }),
        width,
      )
      const p = await ctx.newPage()
      const el = (s) => p.locator(s),
        fail = [],
        requests = []
      p.setDefaultTimeout(30000)
      p.on('pageerror', (e) => fail.push(e.message.slice(0, 120)))
      p.on('request', (r) => {
        if (!r.url().startsWith('http')) return
        const u = new URL(r.url())
        requests.push(u.pathname)
        if (
          u.origin !== new URL(base).origin ||
          (r.method() !== 'GET' && !u.pathname.startsWith('/cdn-cgi/challenge-platform/')) ||
          r.postData()?.includes('data:image')
        )
          fail.push('Unexpected request ' + u.pathname.slice(0, 35))
      })
      const snap = async (n) => {
        await p.waitForTimeout(260)
        await p.screenshot({ path: 'evidence/v06/' + (deployed ? 'live-' : '') + n + width + '.png' })
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), n + ' overflow')
      }
      const local = async () => {
        await el('.ai-local, .ai-name').first().waitFor()
        if (await el('.ai-local').isVisible()) await el('.ai-local').click()
      }
      const choose = async (file) => {
        await el('.sea-box input').nth(1).setInputFiles(file)
        await local()
        await el('.ai-name').waitFor()
      }
      const ready = () => el('.ai-export:enabled').waitFor()
      const tab = async (i) => {
        await el('.sea-more').click()
        await el('#sea-tools>button').first().click()
        await p.waitForTimeout(150)
      }
      const back = async () => {
        await el('.photo-work .sf-heading button').last().click()
        await el('.sea-box input').nth(1).waitFor({ state: 'attached' })
      }
      const start = Date.now()
      const response = await p.goto(base, { waitUntil: 'networkidle', timeout: 45000 })
      assert.equal(response.status(), 200)
      await el('.ai-demo').first().waitFor()
      assert.ok(
        await el('.sea-box').evaluate((el) => getComputedStyle(el).display === 'flex'),
        'capture layout missing',
      )
      await snap('home')
      assert.equal(await el('input[capture=environment]').count(), 1)
      assert.ok(!requests.some((x) => x.includes('inference')))
      let ts = Date.now()
      if (width === 360) {
        await el('.sea-box input').last().setInputFiles('.cache/v06/client/sample.jpg')
        await local()
      } else await choose('.cache/learn/test-0.png')
      await el('.ai-name').waitFor()
      await snap('check')
      console.log(
        width,
        'ready',
        Date.now() - start,
        'photo',
        Date.now() - ts,
        'first',
        await el('.ai-name').inputValue(),
        await el('.ai-check b').innerText(),
      )
      assert.equal(await el('.ai-name').inputValue(), '干贝')
      await el('.ai-form .sea-adjust summary').click()
      await el('.ai-spec').fill('每袋 100 克')
      await el('.ai-price').fill('-50')
      await el('.ai-create').click()
      await el('.sf-warning').first().waitFor()
      await el('.ai-price').fill('89.50')
      await el('.ai-create').click()
      await ready()
      assert.ok(requests.includes('/inference/writer.bin') && requests.includes('/inference/vision.bin'))
      await snap('result')
      const story = await el('.ai-copy').inputValue()
      console.log('story', story)
      assert.match(story, /干贝/)
      assert.doesNotMatch(story, /利润|供应商|认证|功效|包邮|产地|特级|GB-01/)
      await el('.ai-export').click()
      const image = el('.ai-zoom img')
      await image.evaluate((i) => i.decode())
      assert.deepEqual(await image.evaluate((i) => [i.naturalWidth, i.naturalHeight]), [1200, 1600])
      await snap('output')
      if (width === 390) {
        const d = p.waitForEvent('download')
        await el('.ai-zoom a').click()
        const data = fs.readFileSync(await (await d).path())
        fs.writeFileSync('evidence/v06/' + (deployed ? 'live-' : '') + 'output.png', data)
        assert.equal(data.readUInt32BE(16), 1200)
      }
      await el('.ai-zoom button').click()
      if (width === 390) {
        await el('.ai-post').click()
        await el('.ai-zoom img').evaluate((i) => i.decode())
        assert.match(await el('.ai-zoom strong').innerText(), /已复制/)
        assert.match(await p.evaluate(() => window.testCopy), /干贝/)
        await snap('post')
        await el('.ai-zoom button').click()
      }
      if (width < 500) {
        await el('.ai-copy').scrollIntoViewIfNeeded()
        await p.waitForTimeout(650)
        assert.ok(await el('.ai-copy').evaluate((e) => e.getBoundingClientRect().top < innerHeight - 100))
      }
      await el('.ai-copy-btn').click()
      if (width === 360) {
        await el('.ai-post').click()
        await el('.ai-fallback').waitFor()
        assert.equal(await el('.ai-zoom').count(), 0)
      }
      const copied =
        width === 360 ? await el('.ai-fallback').inputValue() : await p.evaluate(() => window.testCopy)
      assert.match(copied, /89.5/)
      assert.match(copied, /100 克/)
      await snap('copy')
      if (width === 390 || width === 360) {
        await el('.sea-looks summary').click()
        for (let i = 0; i < 6; i++) {
          await el('.ai-picker button').nth(i).click()
          await ready()
        }
        await el('.ai-rewrite').click()
        await ready()
        assert.notEqual(await el('.ai-copy').inputValue(), story)
        await el('.ai-buttons .sf-plain').first().click()
        await p.waitForTimeout(300)
        await el('.sea-history').click()
        await el('.sf-gallery article').first().waitFor()
        await p.reload({ waitUntil: 'networkidle' })
        await el('.sf-gallery article>button').first().click()
        await ready()
        assert.match(await el('.ai-copy').inputValue(), /干贝/)
        await back()
        if (width === 390) {
          for (let i = 1; i < 6; i++) {
            await choose('.cache/learn/test-' + i + '.png')
            const guess = await el('.ai-name').inputValue()
            console.log('expected', labels[i], 'got', guess || 'uncertain')
            if (!guess) await el('.ai-name').fill(labels[i])
            else assert.equal(guess, labels[i])
            await el('.ai-voices button')
              .nth(i % 3)
              .click()
            await el('.ai-create').click()
            await ready()
            assert.ok((await el('.ai-copy').inputValue()).includes(labels[i]))
            assert.equal(await el('.ai-info').count(), 0)
            await back()
          }
        }
        const blank = await sharp({ create: { width: 600, height: 400, channels: 3, background: '#eeeeee' } })
          .png()
          .toBuffer()
        await choose({ name: 'blank.png', mimeType: 'image/png', buffer: blank })
        assert.equal(await el('.ai-name').inputValue(), '')
        await el('.ai-name').fill('海参干')
        await el('.ai-create').click()
        await ready()
        assert.match(await el('.ai-copy').inputValue(), /海参干/)
        await tab(4)
        await el('.sf-note button').click()
        await Promise.all([p.waitForEvent('load'), el('.dialog .sf-btn').click()])
      }
      assert.deepEqual(fail, [])
      console.log('PASS', width, 'no business traffic')
      await ctx.close()
    }
  } finally {
    await b.close()
  }
}
run().catch((e) => {
  console.error(e.message.slice(0, 380), e.stack.split('\n').slice(-3).join('\n').slice(-250))
  process.exitCode = 1
})
