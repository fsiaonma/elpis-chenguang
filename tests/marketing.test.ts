import { test } from 'node:test'
import assert from 'node:assert/strict'
import { campaign, brief, publish } from '../app/modules/sea/marketing'
import { defaults, seed } from '../app/modules/sea/core'
test('中秋创作据实报价，分离公开字段与核价', () => {
  const b = brief('帮我做一个中秋节送礼套餐，售价299元，生成一套朋友圈推广素材', seed)
  const result = campaign(seed, defaults, b)
  assert.equal(b.theme, '中秋')
  assert.equal(result.plans[0].calc.total, 29900)
  const p = publish(result.plans[0], b, defaults)
  assert.match(p.moments, /299/)
  assert.match(p.group, /299/)
  assert.notEqual(p.group, p.moments)
  assert.doesNotMatch(JSON.stringify(p), /进价|成本|利润|GB-01|佣金|供应商/)
})
test('营销约束、单品与售罄检查', () => {
  const b = brief('周末促销20盒，单盒299元，要有干贝，不要虾皮，干贝每盒150克', seed)
  assert.equal(
    campaign(
      seed.map((l) => ({ ...l, stock: Math.max(0, l.stock - 1) })),
      defaults,
      b,
    ).plans.length,
    0,
  )
  assert.ok(campaign(seed, defaults, b).plans[0].lines.every((l) => l.name !== '虾皮'))
  const one = brief('干贝单品 99元', seed)
  assert.equal(campaign(seed, defaults, one).plans[0].lines.length, 1)
  assert.equal(campaign(seed, defaults, brief('中秋每盒1元', seed)).plans.length, 0)
})
test('宣传物料数量不覆盖订货量，拒绝非正及越界价格', () => {
  const b = brief('生成一套朋友圈海报，干贝，20盒，售价299', seed)
  assert.equal(b.q.qty, 20)
  assert.equal(b.q.budget, 29900)
  assert.throws(() => brief('单品干贝，售价99999999', seed))
  assert.throws(() => brief('单品干贝，售价-50元', seed))
})
