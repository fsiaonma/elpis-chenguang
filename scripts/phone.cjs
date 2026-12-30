const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const fs = require('fs')
const base = process.env.TRIAL_URL || 'http://127.0.0.1:9041/'
const deployed = base.startsWith('https')
async function run() {
  const b = await chromium.launch({
    headless: true,
    channel: 'chrome',
    args: ['--disable-background-networking'],
  })
  try {
    for (const w of deployed ? [390, 360] : [390, 360, 320, 430, 768, 1440]) {
      const narrow = w < 500
      const ctx = await b.newContext({
        viewport: { width: w, height: w === 320 ? 650 : w === 360 ? 780 : 844 },
        isMobile: narrow,
        hasTouch: narrow,
        acceptDownloads: true,
        userAgent:
          w === 360
            ? 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Mobile Safari/537.36 MicroMessenger/8.0.50'
            : 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.50',
      })
      await ctx.addInitScript((w) => {
        Object.defineProperty(navigator, 'clipboard', {
          value: {
            writeText: async (t) => {
              if (w === 360) throw Error('denied')
              window.copied = t
            },
          },
        })
        if (w === 320) {
          delete window.structuredClone
          delete CanvasRenderingContext2D.prototype.roundRect
          Object.defineProperty(window, 'sessionStorage', {
            get() {
              throw Error('denied')
            },
          })
          Object.defineProperty(window, 'indexedDB', {
            get() {
              throw Error('denied')
            },
          })
        }
      }, w)
      const p = await ctx.newPage(),
        el = (s) => p.locator(s),
        errors = [],
        requests = []
      p.setDefaultTimeout(12000)
      p.on('pageerror', (e) => errors.push(e.message.slice(0, 180)))
      let platformChecks = 0
      p.on('request', (r) => {
        if (!r.url().startsWith('http')) return
        const u = new URL(r.url())
        if (u.origin !== new URL(base).origin) errors.push('Unexpected origin ' + u.origin)
        const payload = r.url() + ' ' + (r.postData() || '')
        for (const term of ['试用海风小铺', 'data:image/', '进价', 'supplier', 'GB-01', '干贝每盒加到'])
          if (payload.includes(term) || payload.includes(encodeURIComponent(term)))
            errors.push('Private test marker in request')
        if (deployed && r.method() === 'POST' && u.pathname.startsWith('/cdn-cgi/challenge-platform/')) {
          platformChecks++
          return
        }

        if (r.url().startsWith('http')) requests.push([r.method(), new URL(r.url()).pathname])
      })
      p.on('response', (r) => {
        if (r.status() >= 400) errors.push([r.status(), new URL(r.url()).pathname])
      })
      const snap = async (n) => {
        await p.waitForTimeout(380)
        await p.screenshot({ path: 'evidence/v06/legacy-' + (deployed ? 'live-' : '') + n + w + '.png' })
        const sw = await p.evaluate(() => document.documentElement.scrollWidth)
        assert.ok(sw <= w, n + ' ' + sw + ' > ' + w)
      }
      const tab = async (i) => {
        if (!i) await el('.sea-back').click()
        else {
          await el('.sea-more').click()
          await el('#sea-tools>button')
            .nth(i === 4 ? 0 : i)
            .click()
          if (i === 1) await el('.shelf-hint button').click()
        }
        await p.waitForTimeout(150)
      }
      const ready = async () => {
        await el('.sf-preview .sf-btn:enabled').waitFor()
        await p.waitForTimeout(480)
      }
      console.log('browser width', w)
      const res = await p.goto(base, { waitUntil: 'networkidle', timeout: 40000 })
      console.log(res.status(), p.url().split('?')[0])
      assert.equal(res.status(), 200)
      await el('.sea-box').waitFor()
      await snap('home')
      await tab(2)
      await el('.sf-composer-panel .sf-btn').click()
      await ready()
      assert.match(await el('.sf-copy').inputValue(), /299/)
      await snap('poster')
      await el('.sf-preview .sf-btn').click()
      await el('.sf-zoom img').evaluate((i) => i.decode())
      assert.deepEqual(
        await el('.sf-zoom img').evaluate((i) => [i.naturalWidth, i.naturalHeight]),
        [1200, 1600],
      )
      await snap('longpress')
      if (w === 390) {
        const d = p.waitForEvent('download')
        await el('.sf-zoom a').click()
        const png = fs.readFileSync(await (await d).path())
        assert.equal(png.readUInt32BE(16), 1200)
        assert.equal(png.readUInt32BE(20), 1600)
      }
      await el('.phone-actions button').click()
      await p.waitForTimeout(650)
      await snap('copy')
      await el('.sf-rule .text').last().click()
      if (w === 360) assert.ok(await el('.sf-copy').evaluate((e) => e.selectionEnd > 0))
      else assert.equal(await p.evaluate(() => window.copied), await el('.sf-copy').inputValue())
      if (w === 390 || w === 360) {
        await el('.sf-rule').last().getByText('微信群话术').click()
        await el('.sf-price input').first().fill('259')
        assert.ok(await el('.sf-preview .sf-btn').isDisabled())
        await el('.sf-price button').click()
        await ready()
        assert.match(await el('.sf-copy').inputValue(), /259/)
        for (let i = 0; i < 6; i++) {
          await el('.sf-styles button').nth(i).click()
          await el('.sf-preview canvas[data-ready=true]').waitFor()
        }
        await el('.sf-preview .sf-plain').click()
        await el('.sea-history').click()
        assert.equal(await el('.sf-gallery article').count(), 2)
        await tab(4)
        await el('.sf-profile .sf-plain').first().click()
        await el('.sf-profile input[type=text]').first().fill('试用海风小铺')
        await el('.sf-profile form .sf-btn').click()
        await p.waitForTimeout(130)
        await p.reload({ waitUntil: 'networkidle' })
        assert.equal(await el('.sf-profile h3').innerText(), '试用海风小铺')
        await el('.sea-history').click()
        await el('.sf-gallery article>button').first().click()
        await ready()
        assert.match(await el('.sf-copy').inputValue(), /259/)
        await tab(3)
        await el('.follow').click()
        await el('.sample').click()
        await p.waitForTimeout(150)
        assert.equal(await el('.mobilebar').count(), 0)
        await el('.undo').click()
        await el('.mobilebar').waitFor()
        await snap('quote')
        await tab(1)
        await el('.sf-product-img input').first().setInputFiles('app/public/studio/gift.png')
        await el('.sf-product-img span').first().filter({ hasText: '本机照片' }).waitFor()
        await el('.sf-goods .text').filter({ hasText: '做推广' }).first().click()
        await el('.sf-composer-panel .sf-btn').click()
        await ready()
        assert.match(await el('.sf-preview small').innerText(), /本机照片/)
        await tab(0)
        await el('.sea-more').click()
        await el('#sea-tools>button').nth(4).click()
        await el('.invite-content img').evaluate((i) => i.decode())
        await snap('share')
        await el('.invite-content .primary').click()
        assert.equal(await el('.invite-content input').inputValue(), base + '?via=share')
        if (w === 390) assert.equal(await p.evaluate(() => window.copied), base + '?via=share')
        await el('.dialog .head button').click()
        await tab(4)
        await el('.sf-note button').click()
        await Promise.all([p.waitForEvent('load'), el('.dialog .sf-btn').click()])
        await el('.sf-profile h3').waitFor()
        await el('.sea-history').click()
        assert.equal(await el('.sf-gallery article').count(), 0)
      }
      assert.deepEqual(errors, [])
      const leaks = requests.filter(
        ([method, path]) => method !== 'GET' || (path.includes('/api/') && path !== '/api/mode'),
      )
      console.log(
        'host checks',
        platformChecks,
        'app requests',
        requests.length,
        'non-static',
        JSON.stringify(leaks).slice(0, 250),
      )
      assert.deepEqual(leaks, [])
      console.log('PASS', w)
      await ctx.close()
    }
  } finally {
    await b.close()
  }
}
run().catch((e) => {
  console.error(e.message.slice(0, 600), e.stack.split('\n').slice(-3).join('\n').slice(-320))
  process.exitCode = 1
})
