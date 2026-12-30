import { test } from 'node:test'
import assert from 'node:assert/strict'
import { localDB } from '../mobile/server/local-db.mjs'
import { vault, merchantIdentity, mediaHash } from '../mobile/server/vault.mjs'
const origin = 'https://fresh.example'
const photo = 'data:image/jpeg;base64,/9j/AAAA'
const shop = { name: '测试', contact: '私信', qr: '', watermark: false }
async function setup() {
  const files = new Map<string, string>()
  const env = {
    DB: localDB(':memory:'),
    BUCKET: {
      put: async (k: string, v: string) => files.set(k, v),
      get: async (k: string) => (files.has(k) ? { body: files.get(k) } : null),
      delete: async (k: string) => files.delete(k),
    },
  }
  const hash = await mediaHash(photo)
  const item = { id: 'p1', name: '干贝', image: hash, price: '55', spec: '半斤' }
  const write = { base: 0, data: { shop, products: [item], works: [] }, media: { [hash]: photo } }
  const call = async (who: string, body?: unknown, suffix = '', extra = {}) => {
    const headers = new Headers({
      origin,
      ...(who
        ? { 'oai-authenticated-user-id': who, 'oai-authenticated-user-email': who + '@example.com' }
        : {}),
    })
    const actor = await merchantIdentity(headers)
    headers.set('X-SF-Account', actor?.id || 'guest')
    headers.set('Content-Type', 'application/json')
    for (const [k, v] of Object.entries(extra)) headers.set(k, String(v))
    const req = new Request(origin + '/api/vault' + suffix, {
      method: body ? 'POST' : 'GET',
      headers,
      body: body ? JSON.stringify(body) : undefined,
    })
    return vault(req, env)
  }
  return { files, env, call, hash, write }
}
test('访客禁止读写，账号只读自己的清单和图片，换号与跨站写入拒绝', async () => {
  const { call, write, hash } = await setup()
  assert.equal((await call('')).status, 401)
  assert.equal((await call('', write)).status, 401)
  assert.equal((await call('a', write, '', { origin: 'https://other.example' })).status, 403)
  assert.equal((await call('a', write, '', { 'X-SF-Account': 'old' })).status, 403)
  assert.equal((await call('a', write)).status, 200)
  assert.equal((await (await call('b')).json()).rev, 0)
  assert.equal((await call('b', undefined, '/' + hash)).status, 404)
  assert.equal((await call('a', undefined, '/' + hash)).text instanceof Function, true)
  assert.equal(await (await call('a', undefined, '/' + hash)).text(), photo)
  assert.equal((await call('b', { ...write, media: {} })).status, 400)
})
test('只允许推广资料，拒绝伪造归属、外链和缺失图片', async () => {
  const { call, write, files } = await setup()
  for (const invalid of [
    { ...write, owner: 'b' },
    { ...write, data: { ...write.data, saved: {} } },
    { ...write, media: {} },
    { ...write, data: { ...write.data, shop: { ...shop, qr: 'https://bad.example' } } },
    { ...write, data: { ...write.data, products: [{ ...write.data.products[0], cost: 100 }] } },
    { ...write, media: { [write.data.products[0].image]: photo + 'AAAA' } },
  ]) {
    assert.equal((await call('a', invalid)).status, 400)
  }
  assert.equal(files.size, 0)
})
test('并发写入只提交一版，复用已传图片，移除后清理对象', async () => {
  const { call, write, files } = await setup()
  const results = await Promise.all([call('a', write), call('a', write)])
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409])
  assert.equal(files.size, 1)
  const k = [...files.keys()][0]
  const next = { ...write, base: 1, media: {} }
  assert.equal((await call('a', next)).status, 200)
  assert.equal([...files.keys()][0], k)
  assert.equal((await call('a', write)).status, 409)
  assert.equal((await call('a', { ...next, base: 2, data: { ...next.data, products: [] } })).status, 200)
  assert.equal(files.size, 0)
  assert.equal((await (await call('a')).json()).rev, 3)
})
test('上传失败保留已提交版本，禁止把缺图版本设为有效', async () => {
  const { call, write, env } = await setup()
  await call('a', write)
  env.BUCKET.put = async () => {
    throw Error()
  }
  const uri = photo + 'AAAA',
    qr = await mediaHash(uri)
  assert.equal(
    (await call('a', { base: 1, data: { ...write.data, shop: { ...shop, qr } }, media: { [qr]: uri } }))
      .status,
    503,
  )
  const result = await (await call('a')).json()
  assert.equal(result.rev, 1)
  assert.equal(result.data.shop.qr, '')
})
import { combineLibraries, encode, materialize } from '../mobile/sync'
test('同图去重，不上传原需求及批次，恢复后保留各版本商品引用', async () => {
  const product = { id: 'x', image: photo, name: '干贝', spec: '100g', price: '35' }
  const work = {
    id: 'w',
    image: photo,
    thumb: photo,
    productId: 'x',
    date: '2026-12-30',
    draft: { title: '干贝' },
    prompt: 'private',
    photoKeys: ['private'],
    count: 12,
    ids: ['private'],
  }
  const local = { shop, products: [product], works: [work] } as any
  const { assets, data } = await encode(local)
  assert.equal(Object.keys(assets).length, 1)
  assert.ok(!JSON.stringify(data).includes('private'))
  const remote = materialize(data, assets, { shop, works: [], products: [] })
  assert.equal(remote.works[0].image, photo)
  assert.equal(remote.works[0].prompt, '')
  local.products[0].price = '40'
  const both = combineLibraries(remote, local, true)
  assert.equal(both.products.length, 2)
  assert.equal(both.works.length, 2)
  assert.equal(both.products[1].id, both.works[1].productId)
  assert.equal(both.products[0].price, '35')
})
