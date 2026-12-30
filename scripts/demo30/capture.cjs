const { chromium } = require('playwright-core')
const fs = require('node:fs')
const cache = '.cache/demo30/'
const base = process.env.LOCAL_DEMO
  ? 'http://127.0.0.1:9041/'
  : 'https://seaflow-h5.active-moth-0679.chatgpt.site/'
async function main() {
  const b = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 780 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
    })
    await p.addInitScript(() =>
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async (t) => (window.copied = t) },
      }),
    )
    p.setDefaultTimeout(33000)
    const meta = {},
      $ = (s) => p.locator(s)
    const shot = async (name, selectors = {}) => {
      await p.screenshot({ path: cache + name + '.png', caret: 'hide', animations: 'disabled' })
      meta[name] = {}
      for (const [k, v] of Object.entries(selectors)) meta[name][k] = await $(v).first().boundingBox()
    }
    p.on('response', (r) => {
      if (r.url().includes('/api/')) console.log(new URL(r.url()).pathname, r.status())
    })
    p.on('requestfailed', (r) => console.log('fail', new URL(r.url()).pathname, r.failure()?.errorText))
    p.on('pageerror', (e) => console.log(e.message.slice(0, 170)))
    const res = await p.goto(base + '?via=chat', { waitUntil: 'networkidle', timeout: 50000 })
    console.log('public site', res.status())
    console.log('title', await p.title(), (await p.locator('body').innerText()).slice(0, 75))
    if (!(await $('.sea-box').isVisible())) await p.reload({ waitUntil: 'networkidle' })
    await $('.sea-box').waitFor({ timeout: 12500 })
    await shot('home', { camera: '.sea-box label' })
    await $('.sea-box input').first().setInputFiles('.cache/v06/client/sample.jpg')
    if ((await $('.ai-agree').isVisible()) || !process.env.LOCAL_DEMO) {
      await $('.ai-agree').waitFor()
      await $('.ai-permit img').evaluate((i) => i.decode())
      await shot('permit', { agree: '.ai-agree' })
      await $('.ai-agree').click()
    }
    if (await $('.ai-load').isVisible()) await shot('loading')
    await $('.ai-name').waitFor()
    console.log('look', await $('.ai-name').inputValue(), await $('.ai-check').innerText())
    if ((await $('.ai-name').inputValue()) !== '干贝') await $('.ai-name').fill('干贝')
    await $('.ai-form .sea-adjust summary').click()
    await shot('identified', { product: '.ai-name', check: '.ai-check', spec: '.ai-spec' })
    await $('.ai-spec').fill('每袋 100 克')
    await $('.ai-spec').blur()
    await $('.ai-create').evaluate((e) => e.scrollIntoView({ block: 'center' }))
    await p.waitForTimeout(480)
    await shot('details', { generate: '.ai-create', spec: '.ai-spec' })
    await $('.ai-create').click()
    if (await $('.ai-load').isVisible()) await shot('writing')
    await $('.ai-export:enabled').waitFor()
    console.log('copy', await $('.ai-content small').first().innerText(), await $('.ai-copy').inputValue())
    await $('.sea-looks summary').click()
    for (const i of [2, 0]) {
      await $('.ai-picker button').nth(i).click()
      await $('.ai-export:enabled').waitFor()
      await p.waitForTimeout(380)
      await $('.ai-post').evaluate((e) => e.scrollIntoView({ block: 'nearest' }))
      await p.waitForTimeout(380)
      const pic = await $('.ai-preview canvas[data-ready=true]').evaluate((c) => c.toDataURL().split(',')[1])
      fs.writeFileSync(cache + 'art' + i + '.png', Buffer.from(pic, 'base64'))
      await shot('style' + i, {
        poster: '.ai-preview',
        picker: '.ai-picker button',
        copy: '.ai-post',
        read: '.ai-copy',
      })
    }
    await $('.ai-copy').click()
    await p.waitForTimeout(680)
    await shot('words', { copy: '.ai-post', words: '.ai-copy' })
    await $('.ai-post').click()
    await $('.ai-zoom img').evaluate((i) => i.decode())
    await shot('save', { picture: '.ai-zoom img' })
    meta.copy = await p.evaluate(() => window.copied)
    console.log(meta.copy)
    fs.writeFileSync(cache + 'meta.json', JSON.stringify(meta, null, 2))
  } finally {
    await b.close()
  }
}
main().catch((e) => {
  console.error(
    e.message.slice(0, 360),
    e.stack.split('\n').filter((s) => s.includes('capture.cjs')),
  )
  process.exitCode = 1
})
