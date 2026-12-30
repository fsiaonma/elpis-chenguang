const { chromium } = require('playwright-core')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const sources = require('../mobile/channels.json')
const prod = 'https://seaflow-h5.active-moth-0679.chatgpt.site/'
const base = process.env.TRIAL_URL || 'http://127.0.0.1:9041/'
const live = base === prod
assert.ok(live || base === 'http://127.0.0.1:9041/')
const dir = 'evidence/v08/' + (live ? 'web-' : 'local-')
const pass = live
  ? fs.readFileSync('data/private/看板口令.txt', 'utf8').trim()
  : process.env.SEAFLOW_REPORT
const decode = async (path) => {
  const sharp = require('sharp'),
    read = require('jsqr')
  const { data, info } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  return read(new Uint8ClampedArray(data), info.width, info.height)?.data
}
async function main() {
  const b = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
    const owner = await b.newPage({ viewport: { width: 1200, height: 960 } })
    const errors = [],
      events = []
    for (const x of [p, owner]) {
      x.setDefaultTimeout(20000)
      x.on('pageerror', (e) => errors.push(e.name))
      await x.addInitScript(() =>
        Object.defineProperty(navigator, 'clipboard', {
          value: { writeText: async (s) => (window.copied = s) },
        }),
      )
    }
    p.on('request', (r) => {
      if (r.method() !== 'POST' || r.url().includes('/cdn-cgi/')) return
      if (!r.url().startsWith(base + 'api/')) return errors.push('external')
      const d = JSON.parse(r.postData())
      if (r.url() === base + 'api/journey') {
        if (
          d.qa !== Number(live) ||
          Object.keys(d).sort().join() !== 'channel,flow,kind,qa,step,visitor' ||
          /私密|测试店铺|image|https:/.test(r.postData())
        )
          errors.push('excess fields')
        events.push(d)
      } else if (
        r.url() !== base + 'api/trial' ||
        d.scope !== (live ? 'qa' : d.mode && ['photo', 'demo'].includes(d.scope) ? d.scope : '')
      )
        errors.push('unexpected post')
    })
    const el = (s) => p.locator(s),
      o = (s) => owner.locator(s)
    const report = async () => {
      const r = await owner.request.post(base + 'api/growth', {
        maxRedirects: 0,
        headers: {
          Origin: new URL(base).origin,
          'X-Seaflow': '7',
          'X-Report-Key': pass,
          'Content-Type': 'application/json',
        },
        data: { days: 7, qa: Number(live) },
      })
      assert.equal(r.status(), 200)
      const data = await r.json()
      assert.ok(!JSON.stringify(data).includes(pass) && !JSON.stringify(data).includes('visitor"'))
      return data.rows
    }
    await owner.goto(base + 'report', { waitUntil: 'networkidle' })
    await o('input[type=password]').waitFor()
    const before = await report()
    const group = (rows) => rows.find((x) => x.channel === 'group') || {}
    const diff = (after, k) => (group(after)[k] || 0) - (group(before)[k] || 0)
    if (!live) await p.route('**/api/journey', (r) => r.fulfill({ status: 503, json: {} }), { times: 1 })
    const askStage = (kind, step) =>
      p.waitForResponse((r) => {
        if (r.url() !== base + 'api/journey' || !r.ok()) return false
        const d = JSON.parse(r.request().postData())
        return d.kind === kind && d.step === step
      })
    const enter = (via) => p.goto(base + '?via=' + via + (live ? '&qa=1' : ''), { waitUntil: 'networkidle' })
    await enter('group')
    const settings = async () => {
      await el('.sea-more').click()
      await el('#sea-tools summary').click()
    }
    await settings()
    await el('.trial-toggle').waitFor()
    assert.equal(events.length, 0)
    await p.screenshot({ path: dir + 'entry.png' })
    await Promise.all([askStage('entry', 0), el('.trial-toggle').click()])
    const start = await report()
    assert.equal(diff(start, 'visitors'), 1)
    assert.equal(diff(start, 'picked'), 0)
    const local = async () => {
      await el('.ai-local,.ai-name').first().waitFor()
      if (await el('.ai-local').isVisible()) await el('.ai-local').click()
      await el('.ai-name').waitFor()
    }
    await el('.sea-more').click()
    await Promise.all([askStage('demo', 5), el('.ai-demo').first().click()])
    await el('.try-own').waitFor()
    await el('.try-own').scrollIntoViewIfNeeded()
    await p.screenshot({ path: dir + 'demo.png' })
    const demo = await report()
    assert.equal(diff(demo, 'demoOnly'), 1)
    assert.equal(diff(demo, 'made'), 0)
    await el('.try-own input').setInputFiles('.cache/learn/test-0.png')
    await local()
    await el('.ai-form .sea-adjust summary').click()
    await el('.ai-spec').fill('私密字段')
    await Promise.all([askStage('photo', 5), el('.ai-create').click()])
    await el('.ai-preview').click()
    await el('.ai-zoom button').click()
    assert.equal(diff(await report(), 'used'), 0)
    await Promise.all([askStage('photo', 6), el('.ai-post').click()])
    await el('.ai-zoom button').click()
    await Promise.all([askStage('entry', 0), enter('chat')])
    await Promise.all([askStage('entry', 0), p.reload({ waitUntil: 'networkidle' })])
    const after = await report()
    for (const k of ['visitors', 'picked', 'loaded', 'checked', 'submitted', 'made', 'used', 'demo'])
      assert.equal(diff(after, k), 1, k)
    for (const k of ['returned', 'reused', 'demoOnly']) assert.equal(diff(after, k), 0, k)
    assert.equal(
      after.find((x) => x.channel === 'chat')?.visitors,
      before.find((x) => x.channel === 'chat')?.visitors,
    )
    assert.deepEqual(
      [...new Set(events.filter((e) => e.kind === 'photo').map((e) => e.step))].sort(),
      [1, 2, 3, 4, 5, 6],
    )
    await settings()
    await el('.trial-toggle').click()
    const len = events.length
    await enter('store')
    assert.equal(events.length, len)
    console.log(
      'PASS participation, demo to real, ordered funnel, preview vs use, first channel, reload, opt-out',
    )
    await o('input[type=password]').fill(pass)
    await o('.unlock').click()
    await o('.growth .score').waitFor()
    const noOverflow = async () =>
      assert.ok(
        await owner.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'layout overflow',
      )
    for (const width of [1200, 390, 320]) {
      await owner.setViewportSize({ width, height: 900 })
      await noOverflow()
      if (!live) await owner.screenshot({ path: dir + 'report' + width + '.png', fullPage: true })
    }
    await o('button.channel-row').filter({ hasText: '微信群' }).click()
    assert.match(await o('.selector').innerText(), /微信群/)
    const download = owner.waitForEvent('download')
    await owner.getByText('渠道报表', { exact: true }).click()
    const data = fs.readFileSync(await (await download).path(), 'utf8')
    assert.ok(data.includes('微信群') && !data.includes(pass) && !data.includes(events[0].visitor))
    await owner.getByText('推广素材', { exact: true }).click()
    for (const { name, id } of sources) {
      await o('.sources button').filter({ hasText: name }).click()
      await o('.qrcode img').evaluate((i) => i.decode())
      await noOverflow()
      await owner.getByText('复制邀请', { exact: true }).click()
      const value = await owner.evaluate(() => window.copied)
      assert.ok(value.includes(prod + '?via=' + id) && !value.includes('report') && !value.includes(pass))
      assert.equal(await decode(await o('.qrcode img').screenshot()), prod + '?via=' + id)
      if (id === 'group') {
        await owner.setViewportSize({ width: 390, height: 900 })
        await owner.screenshot({ path: dir + 'invite.png', fullPage: true })
      }
    }
    assert.deepEqual(errors, [])
    console.log(
      'PASS protected dashboard, source filter, 320/390/1200, CSV, 5 invitation texts and displayed QR codes',
    )
  } finally {
    await b.close()
  }
}
main().catch((e) => {
  console.error(
    String(e.message).replaceAll(pass, '[private]').slice(0, 340),
    e.stack
      .split('\n')
      .filter((l) => l.includes('growth8.cjs'))
      .join(' ')
      .slice(0, 170),
  )
  process.exitCode = 1
})
