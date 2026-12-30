import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  dayNumber,
  orderShelf,
  nextIdea,
  productError,
  composeNew,
  remember,
  productFrom,
} from '../mobile/daily'
import type { Product, Work } from '../app/pages/library'
const a: Product = { id: 'a', name: '干贝', spec: '100克', price: '89.50', image: 'original' }
const b = { ...a, id: 'b', spec: '200克' }
const card = {
  id: 'poster',
  date: '2026-12-20T23:00:00Z',
  productId: 'a',
  draft: { title: '干贝', moments: '昨天的文案' },
  design: 3,
  image: 'original',
  capture: { example: false, price: a.price, spec: a.spec, tone: 0, angle: 1 },
} as Work
test('北京时间零点换日，未推广的规格先推荐，已推广的轮换吃法和版式', () => {
  const day = dayNumber(Date.parse('2026-12-21T15:59:59Z'))
  assert.equal(dayNumber(Date.parse('2026-12-21T16:00:00Z')), day + 1)
  assert.deepEqual(orderShelf([a, b], [card]), [b, a])
  const idea = nextIdea([card], day, 0)
  assert.notEqual(idea.angle, 1)
  assert.notEqual(idea.design, 3)
  assert.equal(nextIdea([], day + 1, 0).angle, (nextIdea([], day, 0).angle + 1) % 3)
})
test('商品更新沿用编号，同名异规格分开，历史快照不变，合成图不可入库', () => {
  const list = remember([a, b], { ...a, price: '95' })
  assert.equal(list.length, 2)
  assert.equal(list[0].price, '95')
  assert.deepEqual(productFrom(card, 'a'), a)
  assert.equal(productFrom({ ...card, capture: { ...card.capture!, example: true } }, 'x'), undefined)
  assert.equal(a.price, '89.50')
})
test('售价和商品输入校验，询价可留空', () => {
  for (const price of ['', '1', '0.01', '123.40']) assert.equal(productError({ ...a, price }), '')
  for (const price of ['0', '-1', '3.100', '1e2', '1000000']) assert.ok(productError({ ...a, price }))
  assert.ok(productError({ ...a, name: ' ' }))
  assert.ok(productError({ ...a, image: '' }))
})
test('相同模型输出不能导致连发重复内容，保留商品名', () => {
  const recent: string[] = []
  for (let i = 0; i < 8; i++) {
    const result = composeNew(
      '手撕鱿鱼',
      0,
      0,
      { lead: '家常', body: '手撕鱿鱼，喜欢的朋友可以私信。' },
      recent,
    )
    assert.ok(result.body.includes('手撕鱿鱼'))
    assert.ok(!recent.includes(result.body))
    recent.unshift(result.body)
  }
})
import { packHistory, unpackHistory } from '../app/pages/library'
test('旧格式可读，重复图片与二维码只存一份，删除原作品后新版仍可完整恢复', () => {
  const first = {
    ...card,
    shopSnapshot: { name: '老店', qr: 'QR_image_data', contact: 'A', watermark: false },
  }
  const second = { ...first, id: 'poster2', shopSnapshot: { ...first.shopSnapshot, name: '新店' } }
  const original = [first, second, card]
  assert.deepEqual(unpackHistory(original), original)
  const packed = packHistory(original)
  assert.equal(JSON.stringify(packed).split('QR_image_data').length, 2)
  assert.equal(JSON.stringify(packed).split('original').length, 2)
  const restored = unpackHistory(packed)
  assert.deepEqual(restored, original)
  assert.deepEqual(unpackHistory(packHistory(restored.slice(1))), [second, card])
})
