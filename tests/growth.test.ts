import test from 'node:test'
import assert from 'node:assert/strict'
import { metrics } from '../mobile/server/metrics.mjs'
import { localDB } from '../mobile/server/local-db.mjs'
const origin = 'https://trial.example'
function setup() {
  const key = 'x'.repeat(43)
  const env = { DB: localDB(':memory:'), SEAFLOW_REPORT: key }
  const call = (path: string, d: any, password = '') =>
    metrics(
      new Request(origin + '/api/' + path, {
        method: 'POST',
        headers: { origin, 'Content-Type': 'application/json', 'X-Seaflow': '7', 'X-Report-Key': password },
        body: JSON.stringify(d),
      }),
      env,
    )
  const hit = (flow: string, v: string, step: number, patch = {}) =>
    call('journey', {
      flow: flow.padStart(32, '0'),
      visitor: v.repeat(32),
      step,
      channel: 'group',
      kind: 'photo',
      qa: 0,
      ...patch,
    })
  const read = async (days = 7, qa = 0) => await (await call('growth', { days, qa }, key)).json()
  const age = (days: number) => env.DB.prepare('UPDATE journeys SET day=day-?').bind(days).run()
  return { call, hit, read, age }
}
test('跨渠道按首次记录去重，最高步骤不回退，示例、直接与测试隔离', async () => {
  const { hit, read } = setup()
  assert.equal((await hit('1', 'a', 0, { kind: 'entry' })).status, 200)
  await hit('2', 'a', 6, { channel: 'chat' })
  await hit('2', 'a', 1)
  await hit('3', 'b', 5, { kind: 'demo', channel: 'store' })
  await hit('4', 'c', 2, { channel: 'direct' })
  await hit('5', 'f', 6, { qa: 1 })
  const { rows } = await read()
  const group = rows.find((r: any) => r.channel === 'group')
  assert.equal(group.used, 1)
  assert.equal(group.made, 1)
  assert.equal(group.visitors, 1)
  assert.equal(group.reused, 0)
  assert.equal(rows.length, 3)
  const demo = rows.find((r: any) => r.channel === 'store')
  assert.equal(demo.demo, 1)
  assert.equal(demo.made, 0)
  assert.equal(demo.picked, 0)
  assert.equal((await read(1, 1)).rows[0].visitors, 1)
})
test('跨天只看旧作不算复用，次日与七日仅纳入已走完观察期的首次生成', async () => {
  const { hit, age, read } = setup()
  for (const v of ['a', 'b', 'c']) await hit(v, v, 5)
  await age(1)
  await hit('11', 'a', 6)
  await hit('12', 'a', 5)
  await hit('13', 'b', 0, { kind: 'entry' })
  await hit('c', 'c', 6)
  const now = (await read()).rows[0]
  assert.equal(now.returned, 2)
  assert.equal(now.reused, 1)
  assert.equal(now.base1, 0)
  assert.equal(now.base7, 0)
  await age(7)
  await hit('14', 'a', 5, { channel: 'share' })
  await hit('15', 'd', 6)
  const r = (await read(30)).rows[0]
  assert.equal(r.base1, 3)
  assert.equal(r.base7, 3)
  assert.equal(r.nextDay, 1)
  assert.equal(r.week, 1)
  assert.equal(r.reused, 1)
  const current = (await read(1)).rows[0]
  assert.equal(current.channel, 'group')
  assert.equal(current.visitors, 2)
  assert.equal(current.reused, 1)
  assert.equal(current.base1, 0)
  await age(31)
  assert.deepEqual((await read(30)).rows, [])
})
test('拒绝非法来源、越界步骤、冒充入口、额外字段与未授权查询', async () => {
  const { hit, call } = setup()
  for (const patch of [
    { channel: 'https://bad.invalid' },
    { raw: '照片' },
    { qa: true },
    { step: 7 },
    { step: -1 },
    { kind: 'entry' },
    { step: 0 },
    { visitor: 'x' },
    { day: 123 },
  ]) {
    assert.equal((await hit('a', 'a', 2, patch)).status, 400)
  }
  assert.equal((await call('growth', { days: 7, qa: 0 })).status, 403)
})
test('同日重新选图与反复导出分开计算，不把重试、换模板和演示计为多次创作', async () => {
  const { hit, read } = setup()
  await hit('b1', 'a', 5)
  await hit('b1', 'a', 6)
  await hit('b2', 'a', 6, { kind: 'demo' })
  assert.equal((await read()).rows[0].multiple, 0)
  await hit('b3', 'a', 5)
  const actual = (await read()).rows[0]
  assert.equal(actual.multiple, 1)
  assert.equal(actual.made, 1)
  assert.equal(actual.reused, 0)
  assert.equal(actual.returned, 0)
})
test('未完成步骤不会虚增后续转化，未选择参与的访客不由其他记录推算', async () => {
  const { read, hit } = setup()
  assert.equal((await read()).rows.length, 0)
  for (let i = 0; i < 7; i++) await hit(String(i), String(i), i, i ? {} : { kind: 'entry' })
  const r = (await read()).rows[0]
  assert.deepEqual(
    ['visitors', 'picked', 'loaded', 'checked', 'submitted', 'made', 'used'].map((k) => r[k]),
    [7, 6, 5, 4, 3, 2, 1],
  )
})

test('用商品库跨日生成算复用，历史浏览和未成功的新作不进入新拍照漏斗', async () => {
  const { hit, read, age } = setup()
  await hit('1', 'a', 5)
  await age(1)
  assert.equal((await hit('2', 'a', 2, { kind: 'reuse' })).status, 400)
  await hit('3', 'a', 4, { kind: 'reuse' })
  assert.equal((await read()).rows[0].reused, 0)
  await hit('3', 'a', 5, { kind: 'reuse' })
  await hit('3', 'a', 6, { kind: 'reuse' })
  const r = (await read(1)).rows[0]
  assert.equal(r.reused, 1)
  assert.equal(r.savedMade, 1)
  assert.equal(r.savedUsed, 1)
  assert.equal(r.picked, 0)
  assert.equal(r.made, 0)
  await age(1)
  assert.equal((await read()).rows[0].nextDay, 1)
})
