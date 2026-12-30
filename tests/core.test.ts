import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  parseLine,
  extract,
  merge,
  solve,
  price,
  customer,
  seed,
  example,
  defaults,
  checkLot,
} from '../app/modules/sea/core'
const order = () => merge({}, extract(example, seed))
test('市斤单包独立核算，佣金及运费整单', () => {
  const lot = parseLine('干贝 A1 散装 100克 120元/市斤 可售1公斤')
  assert.equal(lot.stock, 1000)
  assert.deepEqual(price([{ ...lot, g: 100 }], 1, 5000, { ...defaults, box: 300, shipping: 800, fee: 2 }), {
    goods: 2400,
    box: 300,
    shipping: 800,
    fee: 100,
    total: 5000,
    profit: 1400,
    margin: 28,
  })
})
test('货单歧义、整包、公斤', () => {
  assert.ok(checkLot(parseLine('干贝 120元 可售5')).length)
  assert.ok(checkLot(parseLine('干贝 A2 散装 100克 120元/包 可售2斤')).length)
  const p = parseLine('虾皮 B2 固定 250克 15元/包 可售12包')
  assert.equal(p.stock, 3000)
  assert.equal(price([{ ...p, g: 250 }], 2, 5000, defaults).goods, 3000)
  assert.equal(solve([p], { qty: 2, budget: 5000, weights: { 虾皮: 125 } }, defaults, {}).plans.length, 0)
})
test('条件合并与单批占用，绝不拼批', () => {
  const q = order()
  assert.deepEqual([q.qty, q.budget, q.min, q.target, q.need, q.ban], [20, 29900, 3, 25, ['干贝'], ['虾皮']])
  const q2 = merge(q, extract('干贝每盒加到 150 克，其他要求不变', seed))
  const stock = structuredClone(seed)
  const plans = solve(stock, q2, defaults, {}).plans
  assert.equal(plans.length, 2)
  for (const p of plans) {
    assert.equal(p.lines.find((l) => l.name === '干贝')?.g, 150)
    assert.ok(!p.lines.some((l) => l.name === '虾皮') && p.lines.length >= 3 && p.calc.margin >= 25)
    assert.doesNotMatch(customer(p, q2, defaults), /成本|利润|供应商|备注|批号|佣金/)
  }
  assert.equal(stock[0].stock, 3000)
  stock[0].stock--
  stock.push({ ...stock[0], id: 'small', stock: 1 })
  assert.equal(solve(stock, q2, defaults, {}).plans.length, 0)
})
test('口语、反悔与锁货冲突', () => {
  const a = merge({}, extract('走亲戚，来六份，每份两百块，想要瑶柱，别放鱿鱼干，自己来拿', seed))
  assert.equal(a.qty, 6)
  assert.equal(a.budget, 20000)
  assert.ok(a.ban?.includes('鱿鱼干'))
  const b = merge(a, extract('算了，把干贝换成鱿鱼干', seed))
  assert.ok(b.need?.includes('鱿鱼干') && b.ban?.includes('干贝'))
  assert.equal(b.qty, 6)
  assert.equal(solve(seed, b, defaults, { [seed[0].id]: 100 }).plans.length, 0)
  assert.ok(solve(seed, b, defaults, {}).plans.length)
})
test('预算过低不报价', () =>
  assert.equal(solve(seed, { ...order(), budget: 1 }, defaults, {}).plans.length, 0))
test('同句冲突、规格与偏好不可被静默覆盖', () => {
  const a = merge({}, extract('来八盒每盒180块，必须有特级干贝，最好有花胶，别来虾皮', seed))
  assert.ok(a.prefer?.includes('花胶'))
  assert.equal(a.grades?.['干贝'], '特级')
  assert.equal(
    solve(
      seed.map((l) => ({ ...l, grade: '' })),
      a,
      defaults,
      {},
    ).plans.length,
    0,
  )
  assert.equal(solve(seed, merge(a, extract('要有干贝，不要干贝', seed)), defaults, {}).plans.length, 0)
  assert.equal(merge(a, extract('干贝改成每盒0.15千克', seed)).weights?.['干贝'], 150)
})
test('毛利率临界值用原始金额校验，方案互相独立', () => {
  const q = order()
  for (const p of solve(seed, q, defaults, {}).plans)
    assert.deepEqual(price(p.lines, 20, 29900, defaults), p.calc)
  const lot = { ...seed[0], step: 100, cost: 12001 }
  const cfg = { ...defaults, fee: 2, box: 300, shipping: 800, target: 28 }
  assert.equal(solve([lot], { qty: 1, budget: 5000 }, cfg, {}).plans.length, 1)
  assert.equal(solve([{ ...lot, cost: 12003 }], { qty: 1, budget: 5000 }, cfg, {}).plans.length, 0)
  assert.equal(solve(seed, q, { ...defaults, moq: 21 }, {}).plans.length, 0)
})
test('没有授权请求上下文时禁止直接执行 Skill', async () => {
  const { default: skill } = await import('../app/skills/check-sea.skill')
  await assert.rejects(skill.execute({ operation: 'ask' }, {}), /Denied/)
})
