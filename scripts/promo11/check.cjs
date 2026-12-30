const { chromium } = require('playwright-core')
const fs = require('node:fs'),
  assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const url = pathToFileURL('promo/v11/02-自己留用/邀请与回访助手.html').href
const channels = require('./messages.json')
async function main() {
  const b = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const p = await b.newPage({ viewport: { width: 1200, height: 932 } })
    p.setDefaultTimeout(4800)
    const errors = []
    p.on('pageerror', (e) => {
      errors.push(e.name)
      console.log(e.message.slice(0, 120))
    })
    p.on('request', (r) => {
      if (r.url().startsWith('http')) errors.push('external')
    })
    await p.addInitScript(() =>
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async (text) => (window.copied = text) },
      }),
    )
    await p.goto(url)
    const $ = (s) => p.locator(s)
    const click = (t) => p.getByRole('button', { name: t, exact: true }).click()
    const fit = async () =>
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'overflow')
    await $('#poster').evaluate((i) => i.decode())
    await p.screenshot({ path: 'evidence/promo11/desk.png' })
    for (const [i, c] of channels.entries()) {
      await click(c.name)
      await $('#copy').click()
      assert.ok((await p.evaluate(() => window.copied)).includes(c.body))
      await click('复制链接')
      assert.equal(
        await p.evaluate(() => window.copied),
        'https://seaflow-h5.active-moth-0679.chatgpt.site/?via=' + c.id,
      )
      for (const [id, f] of [
        ['photo', '试用海报.jpg'],
        ['qr', '体验二维码.png'],
      ]) {
        const job = p.waitForEvent('download')
        await $('#' + id).click()
        const dl = await job
        assert.ok(
          fs
            .readFileSync(await dl.path())
            .equals(fs.readFileSync('promo/v11/01-可转发给商家/' + (i + 1) + '-' + c.name + '/' + f)),
        )
      }
    }
    console.log('PASS invitation copy, link copy, five posters and QR downloads')
    for (const width of [320, 390, 768, 1200]) {
      await p.setViewportSize({ width, height: 844 })
      for (const name of ['邀请素材', '回访话术', '记录反馈']) {
        await click(name)
        await fit()
        if (width === 390 && name === '记录反馈') await p.screenshot({ path: 'evidence/promo11/records.png' })
      }
    }
    await click('回访话术')
    await $('#reply1 button').click()
    assert.match(await p.evaluate(() => window.copied), /虾皮/)
    await click('记录反馈')
    await $('#f0').fill('P01')
    await $('#f4').selectOption('自家照片已出图')
    await $('#f8').selectOption('改改再发')
    await $('#memo').fill('试用记录')
    await click('保存记录')
    await p.reload()
    await click('记录反馈')
    assert.match(await $('#records').innerText(), /试用记录/)
    await click('编辑')
    await $('#f8').selectOption('已经发了')
    await $('#f10').selectOption('是')
    await click('保存记录')
    assert.equal(await $('#records .record').count(), 1)
    assert.match(await $('#stats div').last().innerText(), /1 家/)
    const downloads = p.waitForEvent('download')
    await click('导出备份')
    const file = await (await downloads).path()
    p.once('dialog', (d) => d.accept())
    await click('删除')
    assert.equal(await $('.record').count(), 0)
    await $('#file').setInputFiles(file)
    await $('.record').waitFor()
    assert.match(await $('#records').innerText(), /已经发了/)
    assert.deepEqual(errors, [])
    console.log(
      'PASS responsive at 320, 390, 768, 1200. Offline entries, edit, delete, restore JSON. No requests.',
    )
    const q = await b.newPage({ viewport: { width: 390, height: 844 } })
    q.setDefaultTimeout(16000)
    for (const c of channels) {
      const link = 'https://seaflow-h5.active-moth-0679.chatgpt.site/?via=' + c.id
      const res = await q.goto(link, { waitUntil: 'domcontentloaded', timeout: 26000 })
      assert.equal(res.status(), 200)
      await q.locator('.ai-demo').waitFor()
      assert.ok((await q.getByRole('switch').getAttribute('aria-checked')) === 'false')
      assert.ok(await q.locator('.capture-cta').isVisible())
      console.log('PASS public landing', c.id)
    }
  } finally {
    await b.close()
  }
}
main().catch((e) => {
  console.log(
    e.message.slice(0, 180),
    e.stack
      .split('\n')
      .filter((s) => s.includes('check.cjs'))
      .slice(-2),
  )
  process.exitCode = 1
})
