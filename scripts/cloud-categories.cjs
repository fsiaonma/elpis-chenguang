const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
async function run() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const page = await browser.newPage({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 390, height: 844 },
    })
    const base = process.env.TRIAL_URL || 'http://127.0.0.1:9041/'
    const el = (s) => page.locator(s)
    const labels = ['干贝', '鱿鱼干', '海带干', '花胶', '虾皮', '紫菜']
    const posts = []
    page.on('request', (r) => {
      if (r.method() === 'POST' && !r.url().includes('/cdn-cgi/')) posts.push(r.url())
    })
    await page.goto(base, { waitUntil: 'networkidle' })
    let matches = 0
    for (const [i, expected] of labels.entries()) {
      await el('.sea-box input')
        .last()
        .setInputFiles('.cache/learn/test-' + i + '.png')
      await el('.ai-agree').waitFor()
      assert.equal(posts.length, i)
      const preview = await el('.ai-permit img').getAttribute('src')
      const response = page.waitForResponse((r) => r.url() === new URL('/api/look', base).href)
      await el('.ai-agree').click()
      const r = await response
      assert.equal(r.status(), 200)
      assert.ok(JSON.parse(r.request().postData()).image === preview)
      const data = await r.json()
      assert.equal(data.model, 'glm-4v-flash')
      await el('.ai-name').waitFor()
      const shown = await el('.ai-name').inputValue()
      console.log('expected', expected, 'cloud', data.name || 'unknown', 'shown', shown || 'check')
      if (expected === data.name) matches++
      if (shown) assert.equal(shown, expected)
      await el('.photo-work .sf-heading button').last().click()
    }
    assert.deepEqual(
      posts,
      labels.map(() => new URL('/api/look', base).href),
    )
    console.log('Synthetic cloud matches', matches, '/', labels.length)
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e.message.slice(0, 180))
  process.exitCode = 1
})
