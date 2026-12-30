const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const origin = 'https://seaflow-h5.active-moth-0679.chatgpt.site'
async function main() {
  const b = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.name))
    const home = await p.goto(origin + '/?qa=1#shop', { waitUntil: 'domcontentloaded', timeout: 60000 })
    assert.equal(home.status(), 200)
    const login = p.getByRole('link', { name: '使用 ChatGPT 账号登录' })
    await login.waitFor({ timeout: 15000 })
    const link = new URL(await login.getAttribute('href'), origin)
    assert.equal(link.origin, origin)
    assert.equal(link.pathname, '/signin-with-chatgpt')
    assert.equal(link.searchParams.get('return_to'), '/?merchant=1#shop')
    assert.equal(await login.getAttribute('target'), '_top')
    await p.waitForTimeout(800)
    await p.screenshot({ path: 'evidence/v10/web-guest.png' })
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    console.log('PASS public 390px guest page and sign-in target')
    for (const method of ['GET', 'POST']) {
      const r = await p.request.fetch(origin + '/api/vault', {
        method,
        maxRedirects: 0,
        ...(method === 'POST' ? { data: {}, headers: { Origin: origin } } : {}),
      })
      console.log('guest', method, r.status())
      assert.equal(r.status(), 401)
      assert.match(r.headers()['cache-control'], /no-store/)
    }
    const auth = await p.request.get(link.href, { maxRedirects: 0 })
    console.log('sign-in entry status', auth.status())
    assert.ok([302, 303, 307, 308].includes(auth.status()))
    assert.equal(new URL(auth.headers().location, origin).protocol, 'https:')
    assert.deepEqual(errors, [])
    console.log('PASS sign-in redirect, anonymous reads and writes refused')
  } finally {
    await b.close()
  }
}
main().catch((e) => {
  console.error(e.name, e.message.split('\n')[0].slice(0, 110))
  process.exitCode = 1
})
