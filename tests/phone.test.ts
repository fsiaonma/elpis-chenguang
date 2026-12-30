import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createWorkspace } from '../mobile/engine'
test('手机试用各自核价，库存改动不能传播给另一个访客', async () => {
  const a = createWorkspace(),
    b = createWorkspace()
  const run = async (fn: typeof a, action: string, version = 0, data = {}) =>
    (await fn({ data: { action, version, ...data } })).data
  const promo = await run(a, 'campaign', 0, { text: '中秋礼盒，干贝150克，每盒299元，20盒，别放虾皮' })
  assert.equal(promo.options[0].draft.amount, 29900)
  assert.doesNotMatch(JSON.stringify(promo.options[0].draft), /成本|利润|佣金|进价|GB-01|虾皮/)
  assert.equal((await run(a, 'read')).version, 0)
  assert.equal((await run(a, 'ask', 0, { text: '干贝每盒加到150克' })).plans.length, 2)
  assert.equal((await run(a, 'sampleStock', 1)).plans.length, 0)
  assert.equal(
    (await run(a, 'campaign', 2, { text: '中秋礼盒，干贝150克，每盒299元，20盒' })).options.length,
    0,
  )
  assert.equal((await run(b, 'read')).state.lots[0].stock, 3000)
  assert.equal((await run(a, 'undo', 2)).plans.length, 2)
  assert.ok((await run(b, 'config', 0, { c: { fee: 300 } })).error)
  assert.ok((await run(b, 'restore', 0, { saved: {} })).error)
})
