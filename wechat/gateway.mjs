// Independent HTTPS origin registered in the official account console.
// The Sites application receives neither WeChat OAuth credentials nor OpenID.
import { randomBytes, createHash, createHmac } from 'node:crypto'
const random = () => randomBytes(32).toString('hex')
const digest = (s) => createHash('sha256').update(s).digest('hex')
const id = (s) => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s)
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const baseHeaders = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
}
const cookie = '__Host-sf_wx'
const setCookie = (nonce, ttl) =>
  cookie + '=' + nonce + '; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=' + ttl
const redirect = (url, nonce = '') =>
  new Response(null, {
    status: 302,
    headers: { ...baseHeaders, Location: url, 'Set-Cookie': setCookie(nonce, nonce ? 300 : 0) },
  })
export function createGateway(
  { origin, site, appId, appSecret, rootKey, verification, verifyFile },
  exchange = fetch,
  now = Date.now,
) {
  if (
    !/^https:\/\/[a-z0-9.-]+$/.test(origin) ||
    !/^https:\/\/[a-z0-9.-]+$/.test(site) ||
    origin === site ||
    !/^wx[0-9a-zA-Z]{16}$/.test(appId) ||
    !/^[0-9a-zA-Z]{32}$/.test(appSecret) ||
    !id(rootKey)
  )
    throw Error('请配置授权域名、站点、公众号凭据和独立备份主密钥')
  if (
    verifyFile &&
    (!/^MP_verify_[a-zA-Z0-9]+\.txt$/.test(verifyFile) || !/^[a-zA-Z0-9]{8,128}$/.test(verification || ''))
  )
    throw Error('域名验证文件配置无效')
  const cors = {
    ...baseHeaders,
    'Access-Control-Allow-Origin': site,
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
  const flights = new Map(),
    tickets = new Map()
  const fail = (code) => new Response(null, { status: code, headers: cors })
  const finish = (t) => redirect(site + '/#wx=' + t)
  return async (req) => {
    const url = new URL(req.url),
      params = url.searchParams
    if (url.origin !== origin) return fail(400)
    for (const store of [flights, tickets]) for (const [k, v] of store) if (v.end <= now()) store.delete(k)
    if (verifyFile && url.pathname === '/' + verifyFile && req.method === 'GET')
      return new Response(verification, { headers: { ...baseHeaders, 'Content-Type': 'text/plain' } })
    if (url.pathname === '/start' && req.method === 'GET') {
      const challenge = params.get('challenge')
      if (!id(challenge) || !/MicroMessenger/i.test(req.headers.get('User-Agent') || '')) return fail(400)
      if (flights.size >= 3000 || tickets.size >= 3000) return fail(429)
      const state = random(),
        nonce = random()
      flights.set(state, { challenge, nonce, end: now() + 300000 })
      const dest = new URL('https://open.weixin.qq.com/connect/oauth2/authorize')
      dest.search = new URLSearchParams({
        appid: appId,
        redirect_uri: origin + '/return',
        response_type: 'code',
        scope: 'snsapi_base',
        state,
      }).toString()
      return redirect(dest.href + '#wechat_redirect', nonce)
    }
    if (url.pathname === '/return' && req.method === 'GET') {
      const state = params.get('state'),
        code = params.get('code')
      const row = flights.get(state)
      if (!row || !(req.headers.get('Cookie') || '').split(/;\s*/).includes(cookie + '=' + row.nonce))
        return finish('failed')
      flights.delete(state)
      if (!code || !/^[a-zA-Z0-9_-]{5,256}$/.test(code)) return finish('failed')
      try {
        const api = new URL('https://api.weixin.qq.com/sns/oauth2/access_token')
        api.search = new URLSearchParams({
          appid: appId,
          secret: appSecret,
          code,
          grant_type: 'authorization_code',
        }).toString()
        const response = await exchange(api, {
          signal: AbortSignal.timeout(9000),
          redirect: 'error',
          cache: 'no-store',
        })
        if (!response.ok) return finish('failed')
        const data = await response.json()
        if (
          data.errcode ||
          !data.access_token ||
          typeof data.openid !== 'string' ||
          !/^[a-zA-Z0-9_-]{8,128}$/.test(data.openid)
        )
          return finish('failed')
        const key = Array.from(
          createHmac('sha256', Buffer.from(rootKey, 'hex'))
            .update('seaflow/wechat/v1/' + appId + '/' + data.openid)
            .digest(),
          (b) => alphabet[b & 31],
        ).join('')
        const ticket = random()
        tickets.set(digest(ticket), { challenge: row.challenge, key, end: now() + 60000 })
        return finish(ticket)
      } catch {
        return finish('failed')
      }
    }
    if (url.pathname === '/claim') {
      if (req.headers.get('origin') !== site) return fail(403)
      if (req.method === 'OPTIONS') return fail(204)
      if (req.method !== 'POST' || req.headers.get('Content-Type') !== 'application/json') return fail(405)
      try {
        const { ticket, verifier } = await req.json()
        if (!id(ticket) || typeof verifier !== 'string' || !/^[A-HJ-NP-Z2-9]{64}$/.test(verifier))
          return fail(400)
        const row = tickets.get(digest(ticket))
        if (!row || digest(verifier) !== row.challenge) return fail(403)
        tickets.delete(digest(ticket))
        return Response.json({ key: row.key }, { headers: cors })
      } catch {
        return fail(400)
      }
    }
    return fail(404)
  }
}
