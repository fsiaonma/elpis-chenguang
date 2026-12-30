import test from 'node:test'
import assert from 'node:assert/strict'
import { metrics } from '../mobile/server/metrics.mjs'
import { localDB } from '../mobile/server/local-db.mjs'
const key = 'x'.repeat(43)
const origin = 'https://trial.example'
const point = {
  trial: '1'.repeat(32),
  visitor: '2'.repeat(32),
  rev: 1,
  scope: 'photo',
  mode: 'cloud',
  guess: 0,
  verdict: 'yes',
  changed: 0,
  made: 1,
  copied: 1,
  opened: 1,
  art: 'yes',
  words: 'edit',
  intent: 'edit',
  reason: 'robot',
}
function setup() {
  const env = { DB: localDB(':memory:'), SEAFLOW_REPORT: key }
  const post = (route: string, data: any, auth = '', site = origin) =>
    metrics(
      new Request(origin + '/api/' + route, {
        method: 'POST',
        headers: {
          origin: site,
          'Content-Type': 'application/json',
          'X-Seaflow': '7',
          ...(auth ? { 'X-Report-Key': auth } : {}),
        },
        body: JSON.stringify(data),
      }),
      env,
    )
  const submit = (patch = {}) => post('trial', { ...point, ...patch })
  const read = async (scope = 'photo') => await (await post('report', { days: 7, scope }, key)).json()
  return { env, submit, read, post }
}
test('匿名试用按照片更新，按浏览器去重，拒绝旧版本覆盖', async () => {
  const { submit, read } = setup()
  assert.equal((await submit()).status, 200)
  await submit({ rev: 3, intent: 'posted', reason: '', verdict: 'no' })
  await submit({ rev: 2 })
  await submit({ trial: '3'.repeat(32), verdict: 'unsure', intent: '', art: '', words: '', reason: '' })
  await submit({ trial: '4'.repeat(32), scope: 'demo' })
  await submit({ trial: '5'.repeat(32), scope: 'qa' })
  const r = await read()
  assert.equal(r.total.visitors, 1)
  assert.equal(r.total.trials, 2)
  assert.equal(r.total.copied, 2)
  assert.equal(r.total.bad, 1)
  assert.equal(r.total.good, 0)
  assert.equal(r.total.unsure, 1)
  assert.equal(r.total.posted, 1)
  assert.equal(r.total.willing, 1)
  assert.equal(r.total.votes, 1)
  assert.equal(r.total.artYes, 1)
  assert.equal(r.total.wordsEdit, 1)
  assert.equal(r.trend.length, 1)
  assert.equal((await read('all')).total.trials, 3)
  assert.equal((await read('all')).total.visitors, 1)
  assert.equal((await read('demo')).total.trials, 1)
  assert.equal((await read('qa')).total.trials, 1)
  assert.ok(!JSON.stringify(r).includes(point.visitor))
})
test('未判定与未识别不计为正确，筛选依试用开始日', async () => {
  const { submit, read, env } = setup()
  await submit({ guess: -1, verdict: '', intent: 'no' })
  await submit({ trial: '6'.repeat(32), verdict: '', intent: 'yes', reason: '' })
  await submit({ trial: '7'.repeat(32) })
  await env.DB.prepare('UPDATE trials SET day=day-8 WHERE trial=?').bind('7'.repeat(32)).run()
  const r = await read()
  assert.equal(r.total.trials, 2)
  assert.equal(r.total.good, 0)
  assert.equal(r.total.unresolved, 1)
  assert.equal(r.total.willing, 1)
  assert.equal(r.total.votes, 2)
  assert.equal(r.categories[0].trials, 1)
})
test('拒绝越权、跨域、无效枚举、虚假阶段与额外私有字段', async () => {
  const { post, submit, read } = setup()
  for (const patch of [
    { name: '干贝' },
    { photo: 'private' },
    { guess: 999 },
    { trial: 'x' },
    { scope: 'all' },
    { rev: -1 },
    { intent: 'ok' },
    { made: 0 },
    { guess: -1 },
    { reason: '123456' },
    { copied: 2 },
    { price: 89 },
  ])
    assert.equal((await submit(patch)).status, 400)
  assert.equal((await post('trial', point, '', 'https://other.example')).status, 403)
  for (const auth of ['', key + 'x'])
    assert.equal((await post('report', { days: 7, scope: 'photo' }, auth)).status, 403)
  assert.equal((await post('report', { days: 60, scope: 'photo' }, key)).status, 400)
  assert.equal((await read()).total.trials, 0)
})
