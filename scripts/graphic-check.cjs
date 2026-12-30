const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const live = process.env.SF_LIVE === '1'
const base = live ? 'https://seaflow-h5.active-moth-0679.chatgpt.site/' : 'http://127.0.0.1:9041/'
async function run() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
    const q = (s) => p.locator(s).first()
    const requests = []
    await p.route('**/*', (r) => {
      const url = r.request().url()
      if (!url.startsWith(base)) return r.abort()
      if (/\/api\/(look|copy)/.test(url)) {
        requests.push(url)
        return r.abort()
      }
      return r.continue()
    })
    await p.goto(base + '?qa=1', { waitUntil: 'networkidle' })
    await q('.sea-box').waitFor()
    const upload = async (file) => {
      await p.locator('.sea-box input').last().setInputFiles(file)
      await q('.ai-name, .ai-permit').waitFor()
    }
    const files = []
    if (!live && process.env.LOCAL_TEST_IMAGE) files.push(process.env.LOCAL_TEST_IMAGE)
    const chart = await p.evaluate(() => {
      const c = document.createElement('canvas')
      c.width = 1280
      c.height = 720
      const ctx = c.getContext('2d')
      ctx.fillStyle = '#f8f9fc'
      ctx.fillRect(0, 0, 1280, 720)
      ctx.fillStyle = '#222'
      ctx.font = '38px sans-serif'
      ctx.fillText('软件开发流程图', 50, 60)
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = ['#c3d8fc', '#8baffc', '#3e72d5', '#203b98'][i]
        ctx.fillRect(66 + i * 292, 400 - i * 90, 268, 240 + i * 90)
        ctx.fillStyle = '#fff'
        ctx.font = '26px sans-serif'
        ctx.fillText('第 ' + (i + 1) + ' 步', 88 + i * 292, 458 - i * 90)
      }
      return c.toDataURL().split(',')[1]
    })
    files.push({ name: 'chart.png', mimeType: 'image/png', buffer: Buffer.from(chart, 'base64') })
    for (const f of files) {
      await upload(f)
      assert.match(await q('.ai-check').innerText(), /图表或截图/)
      assert.equal(await q('.ai-name').inputValue(), '')
      assert.equal(await q('.ai-create').isDisabled(), true)
      assert.equal(await q('.ai-choice').count(), 0)
      assert.equal(await q('.ai-permit').count(), 0)
      await q('.ai-name').fill('开发课程')
      assert.equal(await q('.ai-create').isEnabled(), true)
      await q('.photo-work .sf-heading button').click()
      console.log('PASS', typeof f === 'string' ? 'local screenshot' : 'chart')
    }
    await upload('.cache/v06/client/sample.jpg')
    if (await q('.ai-local').isVisible()) await q('.ai-local').click()
    await q('.ai-name').waitFor()
    assert.equal(await q('.ai-name').inputValue(), '干贝')
    assert.deepEqual(requests, [])
    console.log('PASS real product and no model uploads')
  } finally {
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
