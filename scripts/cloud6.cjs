const { chromium } = require('playwright-core'),
  assert = require('node:assert/strict')
const base = process.env.TRIAL_URL || 'http://127.0.0.1:9041/'
async function run() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const p = await browser.newPage({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } })
    const el = (s) => p.locator(s)
    const posts = [],
      errors = []
    let agreed = false,
      preview = '',
      successfulCopies = 0
    const timings = new Map()
    const apiChecks = []
    const requireClean = (value) => {
      if (/SEAFLOW_GLM|ZHIPU_API_KEY|Bearer |Authorization:/i.test(value))
        errors.push('unexpected key reference')
    }
    p.on('request', (r) => {
      if (!r.url().startsWith('http')) return
      if (new URL(r.url()).origin !== new URL(base).origin) errors.push('external request')
      if (r.url().includes('/api/')) timings.set(r, Date.now())
      requireClean(JSON.stringify(r.headers()))
    })
    p.on('pageerror', (e) => errors.push(e.name))
    p.on('request', (r) => {
      if (r.method() !== 'POST' || r.url().includes('/cdn-cgi/')) return
      const route = new URL(r.url()).pathname
      if (
        !agreed ||
        !['/api/look', '/api/copy'].includes(route) ||
        new URL(r.url()).origin !== new URL(base).origin
      ) {
        errors.push('unexpected post')
        return
      }
      posts.push(route)
      const d = JSON.parse(r.postData())
      if (route === '/api/look' && d.image !== preview) errors.push('image differs from consent preview')
      if (
        d.agree !== true ||
        Object.keys(d).sort().join(',') !== (route === '/api/look' ? 'agree,image' : 'agree,angle,name,tone')
      )
        errors.push('private fields')
    })
    p.on('response', (r) => {
      const path = new URL(r.url()).pathname
      if (path.startsWith('/api/')) console.log(path, r.status(), Date.now() - timings.get(r.request()), 'ms')
      if (path === '/' || path.startsWith('/assets/') || path.startsWith('/api/'))
        apiChecks.push(
          r
            .text()
            .then((body) => {
              requireClean(body)
              if (path.startsWith('/api/')) {
                if (!r.ok()) return
                const data = JSON.parse(body)
                const keys = Object.keys(data).sort().join(',')
                if (
                  path === '/api/look' &&
                  (keys !== 'detail,layout,model,name' || data.model !== 'glm-4v-flash')
                )
                  errors.push('unexpected vision output')
                if (path === '/api/copy' && (keys !== 'body,lead,model' || data.model !== 'glm-4-flash'))
                  errors.push('unexpected copy output')
              }
            })
            .catch(() => errors.push('response verification failed ' + path.slice(0, 32) + ' ' + r.status())),
        )
    })
    await p.addInitScript(() =>
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async (t) => (window.copied = t) },
      }),
    )
    await p.goto(base, { waitUntil: 'networkidle' })
    const snap = (n) =>
      p.screenshot({ path: 'evidence/v06/' + (base.startsWith('https') ? 'web-' : '') + n + '.png' })
    await snap('start')
    for (let i of [0, 1, 2]) {
      agreed = false
      if (i === 0) await el('.sea-box input').last().setInputFiles('.cache/v06/client/sample.jpg')
      else
        await el('.sea-box input')
          .last()
          .setInputFiles('.cache/learn/commons' + (i - 1) + '.jpg')
      await el('.ai-agree').waitFor({ timeout: 5000 })
      preview = await el('.ai-permit img').getAttribute('src')
      assert.ok(preview.startsWith('data:image/jpeg;base64,'))
      await el('.ai-permit img').evaluate((i) => i.decode())
      assert.ok(
        await el('.ai-permit img').evaluate(
          (i) => i.naturalWidth === i.naturalHeight && i.naturalWidth <= 550,
        ),
      )
      if (!i) await snap('permit')
      agreed = true
      await el('.ai-agree').click()
      await el('.ai-name').waitFor()
      const name = await el('.ai-name').inputValue()
      console.log(i, name, await el('.ai-check').innerText())
      if (!i) await snap('cloud-look')
      assert.match(await el('.ai-check b').innerText(), /GLM-4V|分歧/)
      assert.ok(!name || name === '干贝')
      if (!name) await el('.ai-name').fill('干贝')
      await el('.ai-form .sea-adjust summary').click()
      await el('.ai-spec').fill('100 克 / 袋')
      await el('.ai-price').fill('89')
      await el('.ai-voices button').nth(i).click()
      await el('.ai-create').click()
      await el('.ai-export:enabled').waitFor()
      console.log(await el('.ai-content small').first().innerText(), await el('.ai-copy').inputValue())
      assert.match(await el('.ai-copy').inputValue(), /干贝/)
      if ((await el('.ai-content small').first().innerText()).includes('GLM-4 Flash')) {
        successfulCopies++
        if (i === 1) assert.match(await el('.ai-copy').inputValue(), /送|捎|走亲|带回|看望|礼物|爸妈|长辈/)
        if (i === 2) assert.match(await el('.ai-copy').inputValue(), /私信|留言|找我|私聊|问我/)
      }
      if (!i) {
        await snap('cloud-poster')
        await el('.ai-copy').scrollIntoViewIfNeeded()
        await p.waitForTimeout(550)
        await snap('cloud-copy')
      }
      await el('.ai-post').click()
      await el('.ai-zoom img').evaluate((i) => i.decode())
      assert.match(await p.evaluate(() => window.copied), /100 克/)
      assert.match(await el('.ai-zoom strong').innerText(), /已复制/)
      assert.deepEqual(
        await el('.ai-zoom img').evaluate((i) => [i.naturalWidth, i.naturalHeight]),
        [1200, 1600],
      )
      if (!i) await snap('post')
      await el('.ai-zoom button').click()
      await el('.photo-work .sf-heading button').last().click()
    }
    assert.deepEqual(posts, ['/api/look', '/api/copy', '/api/look', '/api/copy', '/api/look', '/api/copy'])
    await Promise.all(apiChecks)
    assert.deepEqual(errors, [])
    console.log('live cloud copy count', successfulCopies)
    assert.equal(successfulCopies, 3, 'One or more responses used local writing')
    console.log('PASS cloud consent, 3 image drafts, one-click export, network fields')
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e.message.slice(0, 300), e.stack.split('\n').slice(-3).join('\n').slice(-210))
  process.exitCode = 1
})
