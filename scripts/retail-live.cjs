const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const fs = require('node:fs')
async function run() {
  fs.mkdirSync('evidence/brand', { recursive: true })
  const browser = await chromium.launch({ headless: true, channel: 'chrome' })
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    })
    const base =
      process.env.SF_LOCAL === '1'
        ? 'http://127.0.0.1:9041/'
        : 'https://seaflow-h5.active-moth-0679.chatgpt.site/'
    const responses = []
    const localOnly = []
    const leads = []
    page.on('response', async (r) => {
      if (r.url() === base + 'api/copy' && r.ok()) leads.push((await r.json()).lead)
    })
    page.on('response', (r) => {
      if (r.url().startsWith(base + 'api/')) responses.push([new URL(r.url()).pathname, r.status()])
    })
    await page.goto(base + '?qa=1', { waitUntil: 'networkidle' })
    assert.match(await page.title(), /^呈光 AI/)
    const q = (s) => page.locator(s)
    await q('.sea-box').waitFor()
    for (const [i, label] of ['郁金香', '可颂', '手袋'].entries()) {
      const count = responses.length
      await q('.sea-box input')
        .last()
        .setInputFiles('.cache/v06/client/demo-' + (i + 6) + '.jpg')
      await q('.ai-permit').waitFor()
      assert.equal(responses.length, count)
      await q('.ai-agree').click()
      await q('.ai-name').waitFor()
      const name = await q('.ai-name').inputValue()
      console.log('expected', label, 'recognized', name, await q('.ai-check b').innerText())
      if (!name) await q('.ai-name').fill(label)
      await q('.ai-create').click()
      await q('.ai-post:enabled').waitFor()
      if (!(await q('.ai-content small').first().innerText()).includes('GLM-4 Flash')) {
        console.log('Local fallback', label, responses.slice(count))
        await page.screenshot({ path: 'evidence/editorial/fallback-' + i + '.png' })
        await q('.ai-rewrite').click()
        await q('.ai-post:enabled').waitFor()
      }
      const body = await q('.ai-copy').inputValue()
      const layout = await q('.sea-looks small').innerText()
      assert.equal(layout, ['花影', '封面', '留白'][i])
      console.log(
        leads.at(-1),
        await q('.ai-content small').first().innerText(),
        body,
        responses.slice(count),
      )
      await page.screenshot({
        path:
          (process.env.SF_LOCAL === '1' ? 'evidence/editorial/local-cloud-' : 'evidence/brand/cloud-') +
          i +
          '.png',
      })
      assert.doesNotMatch(body, /干贝|下厨|海味|煮粥|煲汤|出炉|内馅|花香|轻巧|真皮/)
      assert.ok(body.includes(name || label))
      assert.doesNotMatch(body, /清新的绿|仪式感|满满|必备|绝绝子|闭眼入|真皮|花香/)
      assert.equal(name, label)
      if (!(await q('.ai-content small').first().innerText()).includes('GLM-4 Flash')) localOnly.push(label)
      await q('.sea-back').click()
    }
    assert.deepEqual(localOnly, [])
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e.message.slice(0, 210))
  process.exitCode = 1
})
