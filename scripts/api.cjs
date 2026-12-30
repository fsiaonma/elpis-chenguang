const assert = require('node:assert/strict'),
  fs = require('node:fs'),
  crypto = require('node:crypto')
const base = 'http://localhost:' + (process.env.PORT || 8041)
async function post(path, body = {}, key = '') {
  const st = String(Date.now())
  const s_sign = crypto
    .createHash('md5')
    .update('klx05hb3n1c9ujp8uhxbs2ikkiowp212_' + st)
    .digest('hex')
  const r = await fetch(base + '/api/' + path, {
    headers: { s_t: st, s_sign, 'Content-Type': 'application/json', 'x-sea-session': key },
    method: 'POST',
    body: JSON.stringify(body),
  })
  const reply = await r.json()
  return r.status === 403 || reply.code === 40301 ? 403 : reply.data
}
async function main() {
  const a = await post('sea/open'),
    b = await post('sea/open')
  assert.ok(a.key && b.key && a.key !== b.key)
  const work = (body, key = a.key) => post('sea/work', body, key)
  assert.equal(await work({ action: 'read' }, 'forged'), 403)
  assert.equal(await post('ai/agent/run', { agent: 'sea', input: 'denied' }), 403)
  const marker = 'SF_PRIVATE_' + crypto.randomUUID()
  const ad = await work({ version: 0, action: 'campaign', text: '中秋送礼，干贝，299元 ' + marker })
  assert.equal(ad.options[0].draft.amount, 29900)
  assert.ok(!JSON.stringify(ad.options[0].draft).includes(marker))
  assert.equal((await work({ action: 'read' })).version, 0)
  const before = new Set(fs.existsSync('data/trace') ? fs.readdirSync('data/trace') : [])
  const r = await work({ version: 0, action: 'ask', text: '干贝每盒加到 150 克，其他要求不变 ' + marker })
  assert.ok(!r.error, r.error)
  assert.equal(r.plans[0].lines.find((l) => l.name === '干贝').g, 150)
  assert.equal((await work({ action: 'read' }, b.key)).version, 0)
  assert.ok((await work({ action: 'read', owner: a.key }, b.key)).error)
  const bad = await work({ version: 1, action: 'sampleStock' })
  assert.equal(bad.plans.length, 0)
  assert.match(bad.reason, /2999/)
  assert.deepEqual(bad.alternatives, ['改为 19 盒', '干贝每盒改为 100 克'])
  const parsed = await work({ version: 2, action: 'parse', text: '干贝 G2 散装 100克 120元/斤 可售2公斤' })
  assert.equal(parsed.rows[0].stock, 2000)
  await new Promise((resolve) => setTimeout(resolve, 500))
  const files = fs.readdirSync('data/trace').filter((name) => !before.has(name))
  assert.ok(files.length > 0)
  for (const d of ['logs', 'data', '.elpis'])
    for (const file of fs.existsSync(d) ? fs.readdirSync(d, { recursive: true }) : []) {
      const p = d + '/' + file
      if (fs.statSync(p).isFile()) assert.ok(!fs.readFileSync(p).includes(marker), p)
    }
  const traces = files.map((n) => fs.readFileSync('data/trace/' + n, 'utf8')).join('')
  assert.ok(traces.includes('check-sea') && traces.includes('checked') && traces.includes('sea.quote'))
  console.log(
    'PASS signed API, private workspaces, denied Agent HTTP, follow-up, inventory, import, trace and log scan',
    files.length,
  )
}
module.exports = { post }
if (require.main === module)
  main().catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
