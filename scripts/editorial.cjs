const { chromium } = require('playwright-core')
const assert = require('node:assert/strict'),
  fs = require('node:fs')
const live = process.env.SF_LIVE === '1'
const base = live ? 'https://seaflow-h5.active-moth-0679.chatgpt.site/' : 'http://127.0.0.1:9041/'
const dir = 'evidence/editorial/' + (live ? 'live-' : 'dev-')
fs.mkdirSync('evidence/editorial', { recursive: true })
async function check(b) {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  const errors = []
  p.on('pageerror', (err) => errors.push(err.message))
  const q = (s) => p.locator(s).first()
  const shot = (key) => p.screenshot({ path: dir + key + '.png', animations: 'disabled' })
  await p.goto(base + '?qa=1', { waitUntil: 'networkidle' })
  await q('.front .concealed').waitFor()
  await shot('home')
  for (const [i, name] of ['郁金香', '可颂', '手袋'].entries()) {
    await p.locator('.folio-index button').nth(i).click()
    await q('.front').click()
    await q('.ai-post:enabled').waitFor()
    const design = await q('.sea-looks small').innerText()
    await shot('post-' + i)
    await q('.ai-preview').click()
    const img = q('.ai-zoom img')
    await img.waitFor()
    assert.deepEqual(
      await img.evaluate(async (im) => {
        await im.decode()
        return [im.naturalWidth, im.naturalHeight]
      }),
      [1200, 1600],
    )
    const data = await img.getAttribute('src')
    if (data?.startsWith('data:image/')) {
      const ext = data.includes('image/png') ? 'png' : 'jpg'
      fs.writeFileSync(dir + name + '.' + ext, Buffer.from(data.split(',')[1], 'base64'))
    }
    await img.screenshot({ path: dir + 'poster-' + i + '.png' })
    await q('.ai-zoom button').click()
    const words = new Set()
    for (let n = 0; n < 3; n++) {
      if (n) {
        await q('.ai-rewrite').click()
        await q('.ai-post:enabled').waitFor()
      }
      const text = await q('.ai-copy').inputValue()
      assert.ok(text.includes(name))
      assert.doesNotMatch(text, /绝绝子|闭眼入|满满|这款|今天想和你分享|给我留言/)
      assert.equal(await q('.sea-looks small').innerText(), design)
      words.add(text)
    }
    console.log(name, design, Array.from(words)[0])
    assert.equal(words.size, 3)
    await q('.sea-back').click()
  }
  await q('input[aria-label="从相册选"]').setInputFiles('.cache/v06/client/sample.jpg')
  if ((await q('html').getAttribute('data-cloud')) === 'on') await q('.ai-local').click()
  await q('.ai-name').waitFor()
  await q('.ai-form .sea-adjust summary').click()
  await q('.ai-price').fill('128.80')
  await q('.ai-spec').fill('净含量 250 克')
  await q('.ai-create').click()
  await q('.ai-post:enabled').waitFor()
  await shot('shop')
  await q('.sea-looks summary').click()
  await p.locator('.ai-picker canvas[data-ready=true]').nth(5).waitFor()
  const imgs = new Set()
  for (let i = 0; i < 6; i++) {
    await p.locator('.ai-picker button').nth(i).click()
    await q('.ai-post:enabled').waitFor()
    const canvas = q('.ai-preview canvas[data-ready=true]')
    imgs.add(await canvas.evaluate((el) => el.toDataURL().length))
    await canvas.screenshot({ path: dir + 'style-' + i + '.png' })
  }
  assert.equal(imgs.size, 6)
  assert.deepEqual(errors, [])
  console.log('6 layouts, rewrites and mobile exports ok')
}
;(async () => {
  const b = await chromium.launch({ headless: true, channel: 'chrome' })
  try {
    await check(b)
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
