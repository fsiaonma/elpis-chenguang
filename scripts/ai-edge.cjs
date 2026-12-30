const { chromium } = require('playwright-core'),
  assert = require('node:assert/strict'),
  fs = require('fs')
async function run() {
  const b = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const p = await b.newPage({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true })
    const base = process.env.TRIAL_URL || 'http://127.0.0.1:9041/'
    const el = (s) => p.locator(s)
    const requests = []
    p.on('request', (r) => {
      if (r.method() !== 'GET' && !r.url().includes('/cdn-cgi/challenge-platform/')) requests.push(r.method())
    })
    await p.goto(base, { waitUntil: 'networkidle' })
    for (let i = 0; i < 2; i++) {
      const path = '.cache/learn/commons' + i + '.jpg'
      if (!fs.existsSync(path)) continue
      await el('.sea-box input').last().setInputFiles(path)
      await el('.ai-local, .ai-name').first().waitFor()
      if (await el('.ai-local').isVisible()) await el('.ai-local').click()
      await el('.ai-name').waitFor()
      const label = await el('.ai-name').inputValue()
      console.log('real image', i, 'suggestion:', label || 'uncertain')
      if (label !== '干贝') await el('.ai-name').fill('干贝')
      await el('.ai-create').click()
      await el('.ai-export:enabled').waitFor()
      assert.match(await el('.ai-copy').inputValue(), /干贝/)
      console.log('generated from real upload', i, await el('.ai-copy').inputValue())
      await el('.photo-work .sf-heading button').last().click()
    }
    assert.deepEqual(requests, [])
    if (!process.env.TRIAL_URL) {
      await p.route('**/inference/*', (r) => r.abort())
      await p.reload()
      await el('.sea-box input')
        .last()
        .setInputFiles({ name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('broken') })
      await el('.sf-warning').first().waitFor()
      await el('.sea-box input').last().setInputFiles('.cache/v06/client/sample.jpg')
      await el('.ai-local, .ai-name').first().waitFor()
      if (await el('.ai-local').isVisible()) await el('.ai-local').click()
      await el('.ai-name').waitFor()
      assert.equal(await el('.ai-name').inputValue(), '')
      await el('.ai-name').fill('干贝')
      await el('.ai-create').click()
      await el('.ai-own').click()
      await el('.ai-export:enabled').waitFor()
      assert.equal(await el('.ai-copy').inputValue(), '干贝')
      assert.match(await el('.ai-content small').first().innerText(), /手写/)
      console.log('PASS unreadable photo, both models unavailable, manual composition')
    }
  } finally {
    await b.close()
  }
}
run().catch((e) => {
  console.log(e.message.slice(0, 230))
  process.exitCode = 1
})
