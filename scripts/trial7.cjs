const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const base = process.env.TRIAL_URL || 'http://127.0.0.1:9041/'
const live = base.startsWith('https:')
assert.ok(['https://seaflow-h5.active-moth-0679.chatgpt.site/', 'http://127.0.0.1:9041/'].includes(base))
const dir = 'evidence/v07/' + (live ? 'web-' : 'local-')
const localKey = process.env.SEAFLOW_REPORT
const pass = live ? fs.readFileSync('data/private/看板口令.txt', 'utf8').trim() : localKey
async function test() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    })
    page.setDefaultTimeout(16000)
    const el = (s) => page.locator(s)
    const click = async (label) => page.getByRole('button', { name: label, exact: true }).click()
    const shots = async (name) => page.screenshot({ path: dir + name + '.png' })
    const errors = [],
      writes = []
    page.on('pageerror', (e) => errors.push(e.name))
    page.on('request', (r) => {
      if (r.method() !== 'POST' || r.url().includes('/cdn-cgi/')) return
      if (r.url() === base + 'api/journey') {
        const payload = JSON.parse(r.postData())
        if (
          payload.qa !== Number(live) ||
          Object.keys(payload).sort().join() !== 'channel,flow,kind,qa,step,visitor'
        )
          errors.push('unexpected journey')
        return
      }
      if (r.url() !== base + 'api/trial') errors.push('other post')
      else {
        const text = r.postData(),
          d = JSON.parse(text)
        if (
          text.length > 600 ||
          /海味|测试|image|data:|敏感|价格|66元/.test(text) ||
          d.scope !== (live ? 'qa' : 'photo')
        )
          errors.push('private data')
        writes.push(d)
      }
    })
    await page.addInitScript(() =>
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {} } }),
    )
    const owner = await browser.newPage({ viewport: { width: 1200, height: 950 } })
    owner.setDefaultTimeout(18000)
    await owner.goto(base + 'report', { waitUntil: 'networkidle' })
    await owner.locator('input[type=password]').waitFor()
    if (!live) await owner.screenshot({ path: dir + 'login.png' })
    const query = async (secret, scope = live ? 'qa' : 'photo') =>
      await owner.request.post(base + 'api/report', {
        maxRedirects: 0,
        headers: {
          Origin: new URL(base).origin,
          'X-Seaflow': '7',
          'X-Report-Key': secret,
          'Content-Type': 'application/json',
        },
        data: { scope, days: 7 },
      })
    assert.equal((await query('w'.repeat(43))).status(), 403)
    const check = async () => {
      const r = await query(pass)
      assert.equal(r.status(), 200)
      const data = await r.json()
      assert.ok(!JSON.stringify(data).includes(pass))
      return data.total
    }
    const before = await check()
    console.log('protected aggregate ok')
    await page.goto(base + (live ? '?qa=1' : ''), { waitUntil: 'networkidle' })
    const upload = async () => {
      await el('.sea-box input').last().setInputFiles('.cache/learn/test-0.png')
      await el('.ai-local,.ai-name').first().waitFor()
      if (await el('.ai-local').isVisible()) await el('.ai-local').click()
      await el('.ai-name').waitFor()
      await el('.sea-feedback summary').click()
    }
    const synced = () =>
      el('.trial-status')
        .filter({ hasText: /已同步|反馈已更新/ })
        .waitFor()
    await upload()
    assert.equal(writes.length, 0)
    if (!live)
      await page.route('**/api/trial', (route) => route.fulfill({ status: 503, json: {} }), { times: 1 })
    await el('.trial-toggle').click()
    if (!live) await click('重新提交')
    await synced()
    await click('认错了')
    await synced()
    await click('认对了')
    await synced()
    await shots('scan')
    await el('.ai-form .sea-adjust summary').click()
    await el('.ai-spec').fill('内部测试')
    await el('.ai-price').fill('66')
    await el('.ai-create').click()
    await el('.ai-post:enabled').waitFor()
    await el('.sea-feedback summary').click()
    await synced()
    await click('改改再发')
    await click('文案不像我')
    await el('.trial-rating').first().getByText('能直接用').click()
    await el('.trial-rating').last().getByText('要修改').click()
    await synced()
    await el('.trial-box').evaluate((node) => node.scrollIntoView({ block: 'center' }))
    await shots('vote')
    await el('.ai-post').click()
    await el('.ai-zoom button').click()
    await synced()
    const first = await check()
    for (const name of [
      'trials',
      'visitors',
      'made',
      'good',
      'votes',
      'edited',
      'copied',
      'opened',
      'artYes',
      'wordsEdit',
    ])
      assert.equal(first[name], before[name] + 1, name)
    assert.equal(first.bad, before.bad)
    assert.equal(first.posted, before.posted)
    await click('已经发了')
    await synced()
    const second = await check()
    assert.equal(second.posted, before.posted + 1)
    assert.equal(second.edited, before.edited)
    assert.equal(second.trials, first.trials)
    await page.reload({ waitUntil: 'networkidle' })
    await upload()
    await synced()
    await click('认错了')
    await synced()
    const third = await check()
    assert.equal(third.bad, before.bad + 1)
    assert.equal(third.visitors, first.visitors)
    assert.equal(third.trials, before.trials + 2)
    const n = writes.length
    await el('.trial-toggle').click()
    await el('.ai-create').click()
    await el('.ai-post:enabled').waitFor()
    assert.equal(writes.length, n)
    assert.deepEqual(errors, [])
    console.log(
      'PASS opt-in, retry, revisions, copy and open, intent vs posting, dedup and opting out',
      writes.length,
    )
    await owner.locator('input').fill('y'.repeat(43))
    await owner.locator('.unlock').click()
    await owner.locator('[role=alert]').waitFor()
    await owner.locator('input').fill(pass)
    await owner.locator('.unlock').click()
    await owner.getByRole('button', { name: '商家反馈' }).click()
    await owner.locator('.metrics').waitFor()
    for (const width of [1200, 390, 320]) {
      await owner.setViewportSize({ width, height: 900 })
      await owner.getByText('近 30 天', { exact: true }).click()
      await owner.locator('main[aria-busy=false]').waitFor()
      assert.ok(
        await owner.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'overflow ' + width,
      )
      await owner.getByText('近 7 天', { exact: true }).click()
      await owner.locator('main[aria-busy=false]').waitFor()
      if (!live) await owner.screenshot({ path: dir + 'dashboard' + width + '.png', fullPage: true })
    }
    await owner.getByText('内置示例', { exact: true }).click()
    await owner.locator('main[aria-busy=false]').waitFor()
    const file = owner.waitForEvent('download')
    await owner.getByText('日报', { exact: true }).click()
    assert.match((await file).suggestedFilename(), /csv$/)
    await owner.getByText('退出', { exact: true }).click()
    await owner.locator('input').waitFor()
    assert.equal(await owner.locator('.metrics').count(), 0)
    console.log('PASS dashboard 320/390/1200, date and source filters, CSV, sign out')
  } finally {
    await browser.close()
  }
}
test().catch((e) => {
  console.error(
    String(e.message).replaceAll(pass, '[private]').slice(0, 330),
    e.stack
      .split('\n')
      .filter((l) => l.includes('trial7.cjs'))
      .join(' ')
      .slice(0, 200),
  )
  process.exitCode = 1
})
