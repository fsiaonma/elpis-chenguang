const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
async function test() {
  const b = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const p = await b.newPage({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true })
    const loc = (s) => p.locator(s)
    const requests = []
    await p.route('**/api/look', (route) => {
      requests.push('look')
      return route.fulfill({ status: 503, json: {} })
    })
    await p.route('**/api/copy', (route) => {
      requests.push('copy')
      return route.fulfill({ status: 429, json: {} })
    })
    await p.goto(process.env.TRIAL_URL || 'http://127.0.0.1:9041/', { waitUntil: 'networkidle' })
    await loc('.sea-box input').last().setInputFiles('.cache/v06/client/sample.jpg')
    await loc('.ai-agree').waitFor()
    assert.equal(requests.length, 0)
    await loc('.ai-agree').click()
    await loc('.ai-name').waitFor()
    assert.match(await loc('.ai-check b').innerText(), /本机/)
    assert.equal(await loc('.ai-name').inputValue(), '干贝')
    await loc('.ai-create').click()
    await loc('.ai-post:enabled').waitFor()
    assert.match(await loc('.ai-content').innerText(), /已在本机生成/)
    assert.deepEqual(requests, ['look', 'copy'])
    await p.screenshot({ path: 'evidence/v06/limited.png' })
    await loc('.photo-work .sf-heading button').first().click()
    await loc('.ai-name').fill('渔家小鱼干')
    await loc('.ai-create').click()
    await loc('.ai-post:enabled').waitFor()
    assert.ok((await loc('.ai-copy').inputValue()).includes('渔家小鱼干'))
    assert.deepEqual(requests, ['look', 'copy'])
    await loc('.photo-work .sf-heading button').last().click()
    await loc('.sea-box input').last().setInputFiles('.cache/v06/client/sample.jpg')
    await loc('.ai-local').click()
    await loc('.ai-name').waitFor()
    await loc('.ai-create').click()
    await loc('.ai-post:enabled').waitFor()
    assert.deepEqual(requests, ['look', 'copy'])
    console.log('PASS simulated cloud 503, 429, re-confirmation, editing and local-only mode')
  } finally {
    await b.close()
  }
}
test().catch((e) => {
  console.error(e.message.slice(0, 200))
  process.exitCode = 1
})
