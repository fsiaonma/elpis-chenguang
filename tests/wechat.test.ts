import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { createGateway } from '../wechat/gateway.mjs'
import { vault, mediaHash } from '../mobile/server/vault.mjs'
import { localDB } from '../mobile/server/local-db.mjs'
const origin = 'https://gateway.example.test',
  site = 'https://site.example.test'
const verifier = 'A'.repeat(64),
  challenge = createHash('sha256').update(verifier).digest('hex')
const config = {
  origin,
  site,
  appId: 'wx' + 'b'.repeat(16),
  appSecret: randomBytes(16).toString('hex'),
  rootKey: randomBytes(32).toString('hex'),
  verifyFile: 'MP_verify_example.txt',
  verification: 'exampletext',
}
function setup() {
  let time = 0,
    identity = 'merchant01'
  const gateway = createGateway(
    config,
    async (url: URL) => {
      assert.equal(url.origin, 'https://api.weixin.qq.com')
      assert.equal(url.pathname, '/sns/oauth2/access_token')
      assert.ok(url.searchParams.get('secret') === config.appSecret)
      return Response.json(identity ? { openid: identity, access_token: 'opaque' } : { errcode: 40029 })
    },
    () => time,
  )
  async function start() {
    const r = await gateway(
      new Request(origin + '/start?challenge=' + challenge, {
        headers: { 'user-agent': 'MicroMessenger/8.0' },
      }),
    )
    const dest = new URL(r.headers.get('location')!)
    assert.equal(dest.origin, 'https://open.weixin.qq.com')
    assert.equal(dest.searchParams.get('scope'), 'snsapi_base')
    assert.equal(dest.searchParams.get('redirect_uri'), origin + '/return')
    assert.ok(!dest.href.includes(config.appSecret))
    const cookie = r.headers.get('set-cookie')!
    assert.match(cookie, /Secure; HttpOnly; SameSite=Lax/)
    return (override?: string) =>
      gateway(
        new Request(origin + '/return?code=abcde&state=' + dest.searchParams.get('state'), {
          headers: { cookie: override ?? cookie.split(';')[0] },
        }),
      )
  }
  const claim = (ticket: string, v = verifier, from = site) =>
    gateway(
      new Request(origin + '/claim', {
        method: 'POST',
        headers: { Origin: from, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticket, verifier: v }),
      }),
    )
  const ticket = async () => {
    const cb = await start()
    return (await cb()).headers.get('location')!.split('#wx=')[1]
  }
  return {
    start,
    claim,
    gateway,
    ticket,
    advance: () => {
      time += 305000
    },
    set: (who: string) => (identity = who),
  }
}
test('公众号基本授权只发一次性票据，浏览器绑定、域名和一次性校验', async () => {
  const { gateway, start, claim } = setup()
  assert.equal(
    await (await gateway(new Request(origin + '/' + config.verifyFile))).text(),
    config.verification,
  )
  const cb = await start()
  assert.equal((await cb('wrong')).headers.get('location'), site + '/#wx=failed')
  const t = (await cb()).headers.get('location')!.split('#wx=')[1]
  assert.match(t, /^[a-f0-9]{64}$/)
  assert.equal((await cb()).headers.get('location'), site + '/#wx=failed')
  assert.equal((await claim(t, verifier, 'https://other.test')).status, 403)
  assert.equal((await claim(t, 'B'.repeat(64))).status, 403)
  const r = await claim(t)
  assert.deepEqual(Object.keys(await r.json()), ['key'])
  assert.equal((await claim(t)).status, 403)
})
test('微信换机稳定，公众号下各个商家相互独立，过期和授权失败不能取回凭据', async () => {
  const { ticket, claim, set, advance, start } = setup()
  const access = async () => (await (await claim(await ticket())).json()).key
  const a = await access()
  assert.ok(a === (await access()))
  set('merchant02')
  assert.ok(a !== (await access()))
  const cb = await start(),
    old = await ticket()
  advance()
  assert.equal((await cb()).headers.get('location'), site + '/#wx=failed')
  assert.equal((await claim(old)).status, 403)
  set('')
  assert.equal(await ticket(), 'failed')
})
test('凭据隔离，错误访问、跨站写入和超额创建被拒绝', async () => {
  const env = { DB: localDB(':memory:'), BUCKET: {} }
  async function call(v: string, other = v, source = site, write = true) {
    const token = await mediaHash(v),
      owner = await mediaHash('seaflow/backup/' + (await mediaHash(other)))
    const headers = {
      'X-SF-Account': owner,
      'X-SF-Backup': token,
      'cf-connecting-ip': '192.0.2.1',
      origin: source,
      'Content-Type': 'application/json',
    }
    return vault(
      new Request(site + '/api/vault', {
        headers,
        method: write ? 'POST' : 'GET',
        body: write
          ? JSON.stringify({
              base: 0,
              data: {
                products: [],
                works: [],
                shop: { name: 'test', contact: '', watermark: false, qr: '' },
              },
              media: {},
            })
          : undefined,
      }),
      env,
    )
  }
  assert.equal((await call('a', 'b')).status, 403)
  assert.equal((await call('a', 'a', 'https://other.example')).status, 403)
  for (let i = 0; i < 10; i++) assert.equal((await call('key' + i)).status, 200)
  assert.equal((await call('extra')).status, 429)
  assert.equal((await (await call('key1', 'key1', site, false)).json()).rev, 1)
  assert.equal((await (await call('other', 'other', site, false)).json()).rev, 0)
})
