import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chooseCopy, parseCopy } from '../mobile/server/api.mjs'
import { retailCopy } from '../mobile/ai/retail'
import { cloudNames } from '../mobile/ai/compose'
import { classes } from '../mobile/ai/writer'
import { artDirection } from '../app/pages/editorial'
test('同一条模型回复可包含嵌套、独立或带标记的两稿，逐条校验后选自然稿', () => {
  const a = { lead: '一抹清新', body: '郁金香花香四溢，让我感受到满满的幸福感，今天一定要买。' }
  const b = { lead: '窗台有花', body: '我想把这几枝郁金香分开插，书桌上放两枝，剩下的留给窗台。' }
  const json = JSON.stringify
  const fence = (o: object) => '~~~json\n' + json(o) + '\n~~~'
  for (const data of [
    json({ ...a, alternate: b }),
    json({ ...b, body: a.body, other: b.body }),
    json([a, b]),
    json(a) + '\n' + json(b),
    json(a) + json({ alternate: b }),
    (fence(a) + '\n' + fence(b)).replaceAll('~', String.fromCharCode(96)),
  ]) {
    assert.deepEqual(chooseCopy(data, '郁金香', 0, 0), b)
  }
  assert.throws(() =>
    chooseCopy(json({ ...a, alternate: { ...b, body: b.body + '新到包邮。' } }), '郁金香', 0, 0),
  )
})
test('日常分享拒绝生硬促销、虚假细节与套话', () => {
  for (const term of [
    '满室生香',
    '满满的幸福感',
    '简单又实用',
    '爆款',
    '私信我',
    '顾客说',
    '真皮',
    '新到',
    '刚出炉',
  ]) {
    const body = '我想把郁金香分放在两个花瓶里，一个放在餐桌上，一个摆在床头。' + term + '。'
    assert.throws(() => parseCopy(JSON.stringify({ lead: '餐桌有花', body }), '郁金香'))
  }
})
test('三种语气、三个角度覆盖所有非专用模型品名和自定义品名', () => {
  for (const name of [...cloudNames, '杏仁可颂', '小号手袋', '手工陶器'].filter(
    (n) => !classes.includes(n),
  )) {
    for (const tone of [0, 1, 2]) {
      const seen = new Set()
      for (const i of [0, 1, 2]) {
        const { lead, body } = retailCopy(name, tone, i)
        assert.ok(body.includes(name), name + ' ' + body)
        assert.doesNotMatch(body, /[@*]|undefined|满满|闭眼入/)
        assert.ok(lead.length >= 3 && lead.length <= 14)
        seen.add(body)
      }
      assert.equal(seen.size, 3)
    }
  }
})
test('照片比例和图像纹理影响选版，极端画幅保留四边', () => {
  const stats = { color: [40, 80, 70], top: 10, bottom: 30, ratio: 0.78 }
  assert.equal(artDirection('手袋', stats), 1)
  assert.equal(artDirection('郁金香', stats), 3)
  assert.equal(artDirection('可颂', stats), 4)
  assert.equal(artDirection('茶具', stats), 4)
  assert.equal(artDirection('茶具', { ...stats, top: 48 }), 3)
  for (const ratio of [0.42, 1.85]) assert.equal(artDirection('可颂', { ...stats, ratio }), 5)
})

test('没有颜色资料时不编造商品颜色，保留日常穿搭建议和带颜色的正式品名', () => {
  for (const detail of ['这抹清新的绿', '粉红色的花瓣', '浅粉花苞', '这抹绿']) {
    const body = '把郁金香插在花瓶里，早上坐下来，抬头就能看见' + detail + '。'
    assert.throws(() => parseCopy(JSON.stringify({ lead: '餐桌边的小花园', body }), '郁金香'))
  }
  for (const [name, body] of [
    ['手袋', '白衬衫和牛仔裤，出门前换只手袋。站远一点照照镜子，连鞋子一起看。'],
    ['绿茶', '午后给自己泡杯绿茶，在窗边坐一会儿。手边那本书刚好翻完。'],
  ]) {
    assert.equal(parseCopy(JSON.stringify({ lead: '日常的搭配', body }), name).body, body)
  }
})
