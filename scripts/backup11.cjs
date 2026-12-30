const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const live = process.env.SF_LIVE === '1'
const site = live ? 'https://seaflow-h5.active-moth-0679.chatgpt.site' : 'http://127.0.0.1:9041'
const target = site + '/?qa=1#shop'
const prefix = 'evidence/v11/' + (live ? 'web-' : 'local-')
const shop = '验收海味铺'
let current
async function run() {
  const b = await chromium.launch({ channel: 'chrome', headless: true })
  let secret = '',
    auth
  const errors = []
  const device = async (w) => {
    const p = (current = await b.newPage({
      viewport: { width: w, height: 840 },
      isMobile: true,
      hasTouch: true,
      userAgent: 'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Mobile MicroMessenger/8.0.51',
    }))
    p.setDefaultTimeout(live ? 30000 : 10000)
    p.on('request', (r) => {
      if (!r.url().startsWith('http')) return
      if (secret && (r.url().includes(secret) || r.postData()?.includes(secret)))
        errors.push('code disclosed')
      if (!r.url().startsWith(site + '/')) errors.push('outbound')
      if (r.url() === site + '/api/vault' && r.method() === 'POST') {
        const headers = r.headers()
        if (headers['x-sf-backup'])
          auth = { 'X-SF-Backup': headers['x-sf-backup'], 'X-SF-Account': headers['x-sf-account'] }
      }
    })
    p.on('pageerror', () => errors.push('pageerror'))
    p.on('response', (r) => {
      if (r.status() >= 400)
        console.log('HTTP', r.status(), new URL(r.url()).pathname.split('/').slice(0, 3).join('/'))
    })
    await p.goto(target, { waitUntil: 'networkidle' })
    return p
  }
  const btn = (p, t) => p.getByRole('button', { name: t, exact: true })
  const click = async (p, t) => {
    current = p
    await btn(p, t).click()
  }
  const shot = async (p, t) => {
    await p.evaluate(() => window.scrollTo(0, 0))
    await p.waitForTimeout(220)
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'overflow')
    await p.screenshot({
      path: prefix + t + '.png',
      maskColor: '#dceae3',
      mask: [p.locator('.keybox output'), p.locator('.entry input')],
    })
  }
  const synchronized = async (p) => {
    await p.locator('.merchant h3').filter({ hasText: '已同步' }).waitFor()
  }
  const clean = async () => {
    if (!auth) return false
    const headers = { ...auth, Origin: site, 'Content-Type': 'application/json' }
    const r = await current.request.get(site + '/api/vault', { headers })
    const { rev } = await r.json()
    if (!rev) return false
    const empty = { shop: { name: '', contact: '', qr: '', watermark: false }, products: [], works: [] }
    const res = await current.request.post(site + '/api/vault', {
      headers,
      data: { base: rev, data: empty, media: {} },
    })
    if (!res.ok()) return false
    const verify = await current.request.get(site + '/api/vault', { headers })
    const d = await verify.json()
    return !d.refs.length && !d.data.products.length && !d.data.works.length && !d.data.shop.name
  }
  try {
    const a = await device(390)
    await btn(a, '创建云备份').waitFor()
    if (live) assert.equal(await btn(a, '微信一键登录').count(), 0)
    await shot(a, 'entry')
    await click(a, '编辑资料')
    await a.locator('.sf-profile input[type=text]').first().fill(shop)
    await a.locator('.sf-profile input[type=text]').last().fill('海味测试')
    await a.locator('.sf-profile input[type=file]').setInputFiles('.cache/v06/client/invite.png')
    await a.locator('.sf-profile img').waitFor()
    await click(a, '保存资料')
    await a.locator('.sf-profile h3').filter({ hasText: shop }).waitFor()
    await click(a, '返回创作')
    await a.locator('.sea-box input').last().setInputFiles('.cache/v06/client/sample.jpg')
    await a.locator('.ai-local,.ai-name').first().waitFor()
    if (await a.locator('.ai-local').isVisible()) await a.locator('.ai-local').click()
    await a.locator('.ai-name').fill('干贝')
    await a.locator('.ai-form .sea-adjust summary').click()
    await a.locator('.ai-spec').fill('半斤装')
    await a.locator('.archive-choice input').check()
    await a.locator('.ai-create').click()
    await a.locator('.save-tip').filter({ hasText: '商品和海报已存' }).waitFor()
    const first = await a.locator('.ai-copy').inputValue()
    await click(a, '历史作品')
    await click(a, '收藏海报')
    await a.locator('.fav-work[aria-pressed=true]').waitFor()
    await click(a, '更多工具')
    await click(a, '我的店铺')
    await click(a, '创建云备份')
    const code = await a.locator('.keybox output').textContent()
    secret = code.replaceAll('-', '')
    assert.ok(secret.length === 32)
    assert.ok(await btn(a, '导入并开启同步').isDisabled())
    await shot(a, 'create')
    await a.locator('.ack input').check()
    await click(a, '导入并开启同步')
    await synchronized(a)
    await a.locator('.cloud-info').filter({ hasText: '1 份海报' }).waitFor()
    assert.ok(auth)
    await shot(a, 'saved')
    console.log('PASS backup code confirmed, guest profile, photo, poster, favorite imported')
    await a.reload({ waitUntil: 'networkidle' })
    await synchronized(a)
    const c = await device(320)
    await click(c, '用恢复码找回')
    await shot(c, 'enter')
    await c.getByLabel('恢复码', { exact: true }).fill('B'.repeat(32))
    await click(c, '查找我的店铺')
    await c.locator('.backup [role=alert]').filter({ hasText: '没有找到' }).waitFor()
    await c.getByLabel('恢复码', { exact: true }).fill(code.toLowerCase())
    await click(c, '查找我的店铺')
    await btn(c, '恢复店铺并开启同步').waitFor()
    await shot(c, 'preview')
    await click(c, '恢复店铺并开启同步')
    await synchronized(c)
    assert.equal(await c.locator('.sf-profile h3').innerText(), shop)
    await click(c, '历史作品')
    await c.locator('.fav-work[aria-pressed=true]').waitFor()
    await c.locator('.work-list article>button').first().click()
    await c.locator('.ai-export:enabled').waitFor()
    assert.ok((await c.locator('.ai-copy').inputValue()) === first)
    await shot(c, 'poster')
    console.log(
      'PASS unknown code rejected, clean browser recovered original store, image, QR, copy and favorite',
    )
    await click(c, '返回创作')
    await c.locator('.daily-make').click()
    await c.locator('.save-tip').filter({ hasText: '已保存到历史海报' }).waitFor()
    await click(c, '更多工具')
    await click(c, '我的店铺')
    await c.locator('.cloud-info').filter({ hasText: '2 份海报' }).waitFor()
    await synchronized(c)
    await click(a, '立即同步')
    await synchronized(a)
    await click(a, '历史作品')
    await a.locator('.work-list article').nth(1).waitFor()
    await click(c, '管理')
    c.on('dialog', (d) => d.accept())
    await c.getByRole('link', { name: '退出账号' }).click()
    await btn(c, '创建云备份').waitFor()
    await click(c, '历史作品')
    assert.equal(await c.locator('.work-list article').count(), 0)
    assert.deepEqual(errors, [])
    console.log('PASS remake, cross-device auto-save, refresh and logout')
  } catch (e) {
    console.log(
      'visible warning',
      await current
        ?.locator('.cloud-warning,.backup [role=alert]')
        .first()
        .innerText({ timeout: 600 })
        .catch(() => 'none'),
    )
    throw e
  } finally {
    try {
      if (auth) {
        assert.ok(await clean(), 'cleanup')
        console.log('PASS removed all synthetic backup images and content')
      }
    } finally {
      await b.close()
    }
  }
}
run().catch((e) => {
  console.error(
    e.name,
    e.message.split('\n')[0].slice(0, 110),
    e.stack
      .split('\n')
      .filter((t) => t.includes('backup11.cjs'))
      .slice(-2),
  )
  process.exitCode = 1
})
