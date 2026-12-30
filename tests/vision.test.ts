import { test } from 'node:test'
import assert from 'node:assert/strict'
import { api, parseLook, parseCopy, checkJPEG } from '../mobile/server/api.mjs'
import { combine } from '../mobile/ai/compose'
import fs from 'node:fs'
const sample = fs.readFileSync('mobile/ai/test.jpg').toString('base64')
const image = 'data:image/jpeg;base64,' + sample
const origin = 'https://trial.example'
const send = (body: any, source = origin) =>
  new Request(origin + '/api/look', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { origin: source, 'content-type': 'application/json', 'X-Seaflow': '6' },
  })
test('图像白名单、来源、同意和未配置时拒绝上送', async () => {
  assert.equal(checkJPEG(image), true)
  for (const raw of [
    'https://example.org/a.png',
    'data:image/jpeg;base64,' + 'A'.repeat(3520),
    image + 'A',
    null,
  ])
    assert.equal(checkJPEG(raw), false)
  assert.equal((await api(send({ image, agree: true }, 'https://other.example'), {})).status, 403)
  assert.equal((await api(send({ image, agree: true }), {})).status, 503)
  for (const data of [{ image }, { image, agree: true, cost: 12 }, { image: 'file:/a', agree: true }])
    assert.equal((await api(send(data), { SEAFLOW_GLM: 'test' })).status, 400)
})
test('视觉输出规范化、有冲突拒绝自动填入、按已确认商品写文案', () => {
  assert.equal(parseLook('{"name":"瑶柱","detail":"米黄短柱状","layout":"散铺"}').name, '干贝')
  assert.equal(parseLook('{"name":"玉米","detail":"优质认证"}').name, '')
  assert.equal(combine('虾皮', '干贝').name, '')
  assert.equal(combine('', '干贝').name, '干贝')
  assert.equal(combine('干贝', '').name, '')
  const ok = {
    lead: '今晚来碗干贝粥',
    body: '白粥煮开，添几粒干贝，厨房里就有了海的味道。你喜欢配什么小菜？',
  }
  assert.deepEqual(parseCopy(JSON.stringify(ok), '干贝'), ok)
  for (const s of [
    '成本价20元',
    '野生特级',
    '可治病',
    '厂家直销',
    '包邮',
    '联系13' + '0'.repeat(9),
    '今日新到',
    'https://example.org',
  ])
    assert.throws(() => parseCopy(JSON.stringify({ ...ok, body: ok.body + s }), '干贝'))
  assert.throws(() => parseCopy(JSON.stringify(ok), '虾皮'))
})
test('送礼和推荐文案保留模型正文并有明确场景，不能跨品名混写', () => {
  const body = '把泡软的干贝撕成丝，陪冬瓜一起炖汤，厚厚的瓜片也能吸足汤汁。'
  const json = JSON.stringify({ lead: '干贝冬瓜汤', body })
  const gift = parseCopy(json, '干贝', 1).body
  assert.ok(gift.includes(body))
  assert.match(gift, /送|捎|走亲/)
  assert.match(parseCopy(json, '干贝', 2).body, /私信|找我|留言/)
  assert.throws(() => parseCopy(JSON.stringify({ lead: '鱿鱼干的吃法', body }), '干贝', 0))
})
test('服务端凭据只发往指定服务，网页响应不暴露认证信息或用户私有字段', async (t) => {
  const token = crypto.randomUUID()
  const key = { SEAFLOW_GLM: token }
  const mode = await api(new Request(origin + '/api/mode'), key)
  assert.deepEqual(await mode.json(), { enabled: true })
  const calls: any[] = []
  t.mock.method(globalThis, 'fetch', async (url: string, options: any) => {
    calls.push({ url, options })
    return Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({ name: '干贝', detail: '浅金色圆柱', layout: '散铺', ignored: token }),
          },
        },
      ],
    })
  })
  const res = await api(send({ image, agree: true }), key)
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await res.json(), {
    name: '干贝',
    detail: '浅金色圆柱',
    layout: '散铺',
    model: 'glm-4v-flash',
  })
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://open.bigmodel.cn/api/paas/v4/chat/completions')
  assert.equal(calls[0].options.headers.Authorization, 'Bearer ' + token)
  assert.equal(calls[0].options.redirect, 'error')
  assert.ok(!calls[0].options.body.includes(token))
  const bad = new Request(origin + '/api/copy', {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json', 'x-seaflow': '6' },
    body: JSON.stringify({ agree: true, name: '干贝', tone: 0, angle: 0, contact: '不能发送' }),
  })
  assert.equal((await api(bad, key)).status, 400)
  assert.equal(calls.length, 1)
})
test('不合格文案最多重写一次，限流和拒绝不重复调用', async (t) => {
  const draft = { lead: '一碗冬瓜汤', body: '干贝先泡软，和切成厚片的冬瓜一起煮，等瓜片半透明了就盛到碗里。' }
  const key = { SEAFLOW_GLM: 'test' }
  const get = () =>
    api(
      new Request(origin + '/api/copy', {
        method: 'POST',
        headers: { origin, 'content-type': 'application/json', 'x-seaflow': '6' },
        body: JSON.stringify({ agree: true, name: '干贝', tone: 0, angle: 1 }),
      }),
      key,
    )
  const outputs = ['干贝包邮', JSON.stringify(draft), '{', '{', 429, 403]
  const signals: AbortSignal[] = []
  t.mock.method(globalThis, 'fetch', async (_: string, opt: any) => {
    signals.push(opt.signal)
    const content = outputs.shift()
    if (typeof content === 'number') return Response.json({}, { status: content })
    return Response.json({ choices: [{ message: { content } }] })
  })
  assert.deepEqual(await (await get()).json(), { ...draft, model: 'glm-4-flash' })
  assert.equal(signals[0], signals[1])
  assert.equal((await get()).status, 502)
  assert.equal((await get()).status, 429)
  assert.equal((await get()).status, 502)
  assert.equal(signals.length, 6)
})

test('自动生成的副标题和正文避免泛称，保留具体商品名', () => {
  const body = '把泡软的干贝撕成丝，陪冬瓜一起炖汤，厚厚的瓜片也能吸足汤汁。'
  for (const term of ['海味', '海 味']) {
    assert.throws(() => parseCopy(JSON.stringify({ lead: term + '进了汤锅', body }), '干贝'))
    assert.throws(() =>
      parseCopy(JSON.stringify({ lead: '干贝冬瓜汤', body: body + term + '上桌。' }), '干贝'),
    )
  }
})

test('非商品判断和图表描述优先于模型给出的商品候选', () => {
  for (const data of [
    { isProduct: false, name: '干贝', detail: '蓝白色阶梯' },
    { isProduct: true, name: '干贝', detail: '代码阶梯图' },
    { isProduct: 'false', name: '干贝' },
    { name: '可颂', detail: '课件截图' },
  ]) {
    const look = parseLook(JSON.stringify({ ...data, layout: '方形' }))
    assert.deepEqual(look, { name: '', detail: '', layout: '' })
    assert.equal(combine('干贝', look.name).name, '')
  }
  assert.equal(
    parseLook(JSON.stringify({ isProduct: true, name: '干贝', detail: '米黄色短圆柱' })).name,
    '干贝',
  )
})
