import assert from 'node:assert/strict'
import app from '../mobile-site/public.mjs'
import { localDB } from '../mobile/server/local-db.mjs'
const env = { DB: localDB(':memory:') }
const origin = 'https://preview.example.test'
const headers = {
  'oai-authenticated-user-id': 'synthetic-user',
  'oai-authenticated-user-email': 'synthetic@example.test',
}
function get(path) {
  return app.fetch(new Request(origin + path, { headers }), env)
}
const home = await get('/')
assert.equal(home.status, 200)
const html = await home.text()
assert.doesNotMatch(html, /data-account=|data-label=/)
assert.ok(html.includes((process.env.CHENGUANG_ORIGIN || 'https://seaflow-h5.active-moth-0679.chatgpt.site') + '/chenguang.jpg'))
assert.equal((await get('/api/vault')).status, 401)
assert.deepEqual(await (await get('/api/mode')).json(), { enabled: false })
for (const path of ['/invite.png', '/studio/catalog.webp', '/sample.jpg', '/inference/vision.bin']) {
  const asset = await get(path)
  assert.equal(asset.status, 200, path)
  assert.ok((await asset.arrayBuffer()).byteLength > 1000, path)
}
const request = new Request(origin + '/api/copy', {
  method: 'POST', body: '{}', headers: { ...headers, Origin: origin, 'Content-Type': 'application/json', 'X-Seaflow': '6' }
})
assert.equal((await app.fetch(request, env)).status, 503)
console.log('PASS public Worker, assets, untrusted headers and no-key mode')
