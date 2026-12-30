const assert = require('node:assert/strict')
const {
  solve,
  price,
  customer,
  merge,
  extract,
  parseLine,
  checkLot,
  defaults,
  seed,
} = require('../dist/modules/sea/core')
const rules = { ...defaults, box: 300, shipping: 800, fee: 2 }
const lot = parseLine('干贝 A1 散装 100克 120元/市斤 可售1公斤')
assert.deepEqual(price([{ ...lot, g: 100 }], 1, 5000, rules), {
  goods: 2400,
  total: 5000,
  fee: 100,
  box: 300,
  shipping: 800,
  profit: 1400,
  margin: 28,
})
assert.ok(checkLot(parseLine('干贝 120元/包')).length)
const start = merge(
  {},
  extract(
    '给老客户配 20 盒，单盒含运费不超 299 元，每盒至少 3 样，要有干贝，不要虾皮。商家要求贡献利润率至少 25%。',
    seed,
  ),
)
const modified = merge(start, extract('干贝每盒加到 150 克，其他要求不变', seed))
const available = structuredClone(seed)
const result = solve(available, modified, defaults, {})
assert.equal(result.plans.length, 2)
for (const plan of result.plans) {
  assert.ok(plan.lines.length >= 3)
  assert.equal(plan.lines.find((l) => l.name === '干贝').g, 150)
  assert.ok(plan.lines.every((l) => l.name !== '虾皮' && l.g * 20 <= l.stock))
  assert.ok(plan.calc.margin >= 25)
  assert.equal(plan.calc.total, 598000)
  const text = customer(
    { ...plan, lines: plan.lines.map((l) => ({ ...l, supplier: 'secret supplier', memo: 'secret memo' })) },
    modified,
    defaults,
  )
  assert.doesNotMatch(text, /secret|成本|利润|佣金|进价|批次|GB-01|供应商/)
  assert.match(text, /干贝 150克/)
}
assert.equal(available[0].stock, 3000)
available[0].stock = 2999
available.push({ ...available[0], id: 'EXTRA', stock: 1 })
const short = solve(available, modified, defaults, {})
assert.equal(short.plans.length, 0)
assert.match(short.reason, /缺 1 克/)
const last = merge(modified, extract('反悔了，干贝改到100克，别加花胶', seed))
assert.equal(last.qty, 20)
assert.ok(solve(available, last, defaults, {}).plans.every((p) => p.lines.every((l) => l.name !== '花胶')))
assert.equal(solve(available, last, defaults, { 'HJ-04': 25 }).plans.length, 0)
assert.equal(solve(available, { ...last, budget: 100 }, defaults, {}).plans.length, 0)
console.log(
  'PASS independent acceptance — packaging, unit cost, contribution, availability, batch isolation, lock, revision, infeasible, customer projection',
)
const { brief, campaign, publish } = require('../dist/modules/sea/marketing')
const ad = brief('中秋团购20盒，每盒299元，干贝150克，不要虾皮', seed)
const choices = campaign(seed, defaults, ad)
assert.equal(campaign(available, defaults, ad).plans.length, 0)
assert.ok(choices.plans.length)
for (const plan of choices.plans) {
  const draft = publish(plan, ad, defaults)
  assert.equal(draft.amount, 29900)
  assert.match(draft.moments, /干贝 150g/)
  assert.match(draft.group, /20盒核价/)
  assert.doesNotMatch(JSON.stringify(draft), /虾皮|进价|成本|贡献|利润|佣金|供应商|GB-01/)
}
console.log('PASS campaign feasibility, channel drafts, public fields')
