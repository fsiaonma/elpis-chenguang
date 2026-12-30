const assert = require('node:assert/strict')
const { post } = require('./api.cjs')
async function main() {
  const a = await post('sea/open')
  if (a.provider !== 'local') throw Error('本次回归仅适用于本机模型')
  const send = async (action, text, version = 0) =>
    post('sea/work', { online: true, action, text, version }, a.key)
  const work = await send('campaign', '中秋送礼，要有干贝，每盒299元，温暖一点')
  assert.ok(work.generated, work.error || '未生成开场白')
  console.log(work.options[0].draft.moments)
  assert.equal(work.options[0].draft.amount, 29900)
  assert.ok(work.options[0].draft.items.some((i) => i.name === '干贝'))
  assert.equal((await post('sea/work', { action: 'read' }, a.key)).version, 0)
  const first = await send('ask', '这回只要七盒，每份预算两百六十块，放干贝，不要紫菜，我自己拿。')
  assert.equal(first.state.q.qty, 7)
  const changed = await send('ask', '想了想把干贝换成鱿鱼干，寄过来吧', 1)
  assert.ok(changed.plans[0].lines.some((l) => l.name === '鱿鱼干'))
  assert.equal(changed.state.q.delivery, '含运')
  assert.equal(changed.state.q.budget, 26000)
  console.log('PASS actual local model, Agent and Skill, private marketing, quote revision')
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
