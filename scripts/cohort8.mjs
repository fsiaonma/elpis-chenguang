// Local, in-memory fixtures. No external destination. The badge stays on the exported sample.
import { chromium } from 'playwright-core'
import { metrics } from '../mobile/server/metrics.mjs'
import { localDB } from '../mobile/server/local-db.mjs'
import assert from 'node:assert/strict'
const DB = localDB(':memory:')
const key = crypto.randomUUID()
const today = Math.floor((Date.now() + 28800000) / 86400000)
let id = 0
const put = (v, channel, ago, step, kind = step ? 'photo' : 'entry') =>
  DB.prepare('INSERT INTO journeys (flow,visitor,day,channel,kind,step,qa) VALUES(?,?,?,?,?,?,0)')
    .bind(String(++id), v, today - ago, channel, kind, step)
    .run()
for (const [j, channel] of ['group', 'store', 'moments', 'share', 'chat', 'direct'].entries()) {
  const total = [34, 12, 21, 10, 16, 3][j]
  const made = [16, 8, 6, 5, 12, 2][j]
  for (let i = 0; i < total; i++) {
    const v = 'sample-' + j + '-' + i,
      ago = 10 + j
    put(v, channel, ago, 0)
    if (i % 4 === 0) put(v, channel, ago, 5, 'demo')
    if (i < made) {
      put(v, channel, ago, i % 5 === 0 ? 5 : 6)
      if (i % 3 === 0) put(v, 'direct', ago - 1, 5)
      if (i % 5 === 0) put(v, 'direct', ago - 3, 6)
      if (i % 2 === 0) put(v, 'direct', 2, 0)
    } else if (i % 3) put(v, channel, ago, [0, 1, 2, 3, 3, 3, 4][i % 7])
  }
}
const b = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const p = await b.newPage({ viewport: { width: 1200, height: 900 } })
  const origin = 'http://127.0.0.1:9041'
  await p.route('**/api/growth', async (route) => {
    const r = await metrics(
      new Request(origin + '/api/growth', {
        method: 'POST',
        headers: { origin, 'Content-Type': 'application/json', 'X-Seaflow': '7', 'X-Report-Key': key },
        body: route.request().postData(),
      }),
      { DB, SEAFLOW_REPORT: key },
    )
    await route.fulfill({ status: r.status, json: await r.json() })
  })
  await p.goto(origin + '/report')
  await p.locator('input[type=password]').fill(key)
  await p.locator('.unlock').click()
  await p.getByText('近 30 天', { exact: true }).click()
  await p.locator('main[aria-busy=false]').waitFor()
  assert.equal(await p.locator('.score b').first().innerText(), '96')
  assert.equal(await p.locator('.score b').nth(1).innerText(), '51%')
  assert.equal(await p.locator('.meter').count(), 8)
  assert.ok((await p.locator('.repeat').innerText()).includes('/ 49'))
  await p.evaluate(() => {
    document.querySelector('header span').textContent = '模拟数据 · 仅演示'
    document.querySelector('h1').textContent = '商家试用看板 · 模拟数据'
  })
  await p.screenshot({ path: 'evidence/v08/模拟数据-渠道与复用.png', fullPage: true, animations:'disabled' })
  await p.locator('.channel-row').filter({ hasText: '微信私聊' }).click()
  assert.equal(await p.locator('.score b').first().innerText(), '16')
  assert.equal(await p.locator('.score b').nth(1).innerText(), '75%')
  console.log('PASS local simulated cohort, 96 unique, 49 eligible, 16 filtered')
} finally {
  await b.close()
}
