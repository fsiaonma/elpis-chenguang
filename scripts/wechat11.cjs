const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const site = 'https://site.example.test',
  origin = 'https://gateway.example.test'
async function run() {
  const { createGateway } = await import('../wechat/gateway.mjs')
  const b = await chromium.launch({ channel: 'chrome', headless: true })
  const secret = crypto.randomBytes(16).toString('hex')
  const gateway = createGateway(
    {
      site,
      origin,
      appId: 'wx' + 'x'.repeat(16),
      appSecret: secret,
      rootKey: crypto.randomBytes(32).toString('hex'),
    },
    async () => Response.json({ openid: 'testmerchant1', access_token: 'opaque' }),
  )
  const device = async (w) => {
    const p = await b.newPage({
      viewport: { width: w, height: 830 },
      isMobile: true,
      hasTouch: true,
      userAgent: 'Mobile MicroMessenger/8.0',
    })
    p.setDefaultTimeout(7000)
    await p.route('**/*', async (route) => {
      const r = route.request(),
        url = new URL(r.url())
      if (url.origin === site) {
        const local = 'http://127.0.0.1:9041'
        const headers = { ...r.headers(), origin: local }
        delete headers.host
        const res = await p.request.fetch(local + url.pathname + url.search, {
          headers,
          method: r.method(),
          data: r.postData() || undefined,
        })
        return route.fulfill({ response: res })
      }
      if (url.origin !== origin) return route.abort()
      const req = new Request(url, {
        method: r.method(),
        headers: await r.allHeaders(),
        body: r.postData() || undefined,
      })
      const response = await gateway(req)
      if (url.pathname === '/start') {
        const auth = new URL(response.headers.get('location'))
        const state = auth.searchParams.get('state')
        assert.ok(state)
        const cb = await gateway(
          new Request(origin + '/return?code=mockwx&state=' + state, {
            headers: { Cookie: response.headers.get('set-cookie').split(';')[0] },
          }),
        )
        const to = cb.headers.get('location')
        assert.ok(to.startsWith(site + '/#wx='))
        return route.fulfill({
          contentType: 'text/html',
          body: '<meta http-equiv="refresh" content="0;url=' + to + '">',
        })
      }
      return route.fulfill({
        status: response.status,
        headers: Object.fromEntries(response.headers),
        body: await response.text(),
      })
    })
    return p
  }
  const click = async (p, t) => p.getByRole('button', { name: t, exact: true }).click()
  const ready = async (p) => p.locator('.merchant-top p').filter({ hasText: '微信店铺' }).waitFor()
  const done = async (p) => p.locator('.merchant h3').filter({ hasText: '已同步' }).waitFor()
  try {
    const a = await device(390)
    await a.goto(site + '/#shop')
    await click(a, '微信一键登录')
    await ready(a)
    await click(a, '开启云同步')
    await done(a)
    await click(a, '编辑资料')
    await a.locator('.sf-profile input[type=text]').first().fill('微信换机演练')
    await click(a, '保存资料')
    await a.locator('.cloud-info b').filter({ hasText: '微信换机演练' }).waitFor()
    const c = await device(320)
    await c.goto(site + '/?via=group')
    await ready(c)
    await click(c, '恢复店铺并开启同步')
    await done(c)
    await c.locator('.sf-profile h3').filter({ hasText: '微信换机演练' }).waitFor()
    assert.equal(new URL(c.url()).hash, '#shop')
    assert.equal(new URL(c.url()).searchParams.get('via'), 'group')
    await c.screenshot({ path: 'evidence/v11/simulated-wechat.png' })
    const d = await device(360)
    await d.goto(site + '/#wx=failed')
    await d.locator('.backup [role=alert]').filter({ hasText: '微信授权未完成' }).waitFor()
    console.log('PASS simulated WeChat two devices, automatic entry, retry after failure, no ChatGPT login')
  } finally {
    await b.close()
  }
}
run().catch((e) => {
  console.log(
    e.name,
    e.message.split('\n')[0],
    e.stack.split('\n').filter((t) => t.includes('wechat11.cjs')),
  )
  process.exitCode = 1
})
