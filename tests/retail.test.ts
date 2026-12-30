import { test } from 'node:test'
import assert from 'node:assert/strict'
import { combine, visionNames } from '../mobile/ai/compose'
import { retailCopy } from '../mobile/ai/retail'
import { parseLook, parseCopy } from '../mobile/server/api.mjs'

test('扩展品类保留旧识别编号，仅接受标准商品名或对应别名', () => {
  assert.deepEqual(visionNames.slice(0, 12), [
    '干贝',
    '虾皮',
    '花胶',
    '鱿鱼干',
    '海带干',
    '紫菜',
    '海参干',
    '虾米',
    '墨鱼干',
    '鲍鱼干',
    '蚝干',
    '鱼干',
  ])
  assert.equal(new Set(visionNames).size, visionNames.length)
  for (const name of visionNames) assert.equal(parseLook(JSON.stringify({ name })).name, name)
  assert.equal(parseLook('{"name":"手提包"}').name, '手袋')
  assert.equal(parseLook(JSON.stringify({ name: '手机13' + '0'.repeat(9) })).name, '')
  assert.equal(combine('虾皮', '郁金香').name, '郁金香')
})
test('非食品文案不带烹调建议，送礼兜底也按品类生成', () => {
  for (const name of ['郁金香', '可颂', '手袋', '耳机', '陶瓷摆件']) {
    for (let tone = 0; tone < 3; tone++) {
      const texts = [0, 1, 2].map((i) => retailCopy(name, tone, i).body)
      assert.equal(new Set(texts).size, 3)
      for (const s of texts) {
        assert.ok(s.includes(name))
        assert.doesNotMatch(s, /下厨|煮粥|干贝|一起吃|炒菜|煲汤/)
      }
    }
  }
  const draft = parseCopy(
    JSON.stringify({
      lead: '出门的随身搭配',
      body: '平时选手袋时，我会先想想常穿的那几件外套，搭起来顺眼才会常用。',
    }),
    '手袋',
    1,
  )
  assert.doesNotMatch(draft.body, /做饭|食材/)
})

test('文案不凭商品名推断时效、配料、花香和材质', () => {
  for (const [name, claim] of [
    ['可颂', '刚出炉'],
    ['可颂', '柔软的内馅'],
    ['郁金香', '花香四溢'],
    ['手袋', '真皮'],
    ['手袋', '轻巧'],
  ]) {
    assert.throws(() =>
      parseCopy(
        JSON.stringify({
          lead: '今天的搭配',
          body: '今天想和你聊聊这款' + name + '，' + claim + '。想了解更多细节的朋友可以私信我。',
        }),
        name,
      ),
    )
  }
})
