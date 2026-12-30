import { localDB } from './local-db.mjs'
import { createServer } from 'node:http'
import { statSync } from 'node:fs'
import { Readable } from 'node:stream'
const port = Number(process.env.PHONE_PORT || 9041)
const origin = 'http://127.0.0.1:' + port
const DB = localDB(process.env.SF_TEST === '1' ? ':memory:' : '.cache/v07-preview.sqlite')
// This adapter is local only. Do not pass identity headers from localhost callers to the Worker.
const files = new Map()
const BUCKET = {
  async put(k, v) {
    files.set(k, v)
  },
  async get(k) {
    return files.has(k) ? { body: files.get(k) } : null
  },
  async delete(k) {
    files.delete(k)
  },
}
const server = createServer(async (req, res) => {
  try {
    if (req.headers.host !== new URL(origin).host || !req.url.startsWith('/')) {
      res.writeHead(403).end()
      return
    }
    const bundle = new URL('../../mobile-site/worker/index.js', import.meta.url)
    bundle.search = '?rev=' + statSync(bundle).mtimeMs
    const { default: worker } = await import(bundle.href)
    delete req.headers['oai-authenticated-user-id']
    delete req.headers['oai-authenticated-user-email']
    const mock =
      process.env.SF_TEST === '1' && req.headers.cookie?.match(/(?:^|; )sf_fixture=(alice|bob)(?:;|$)/)?.[1]
    if (mock) {
      req.headers['oai-authenticated-user-id'] = 'test-' + mock
      req.headers['oai-authenticated-user-email'] = mock + '@example.test'
    }
    const request = new Request(origin + req.url, {
      method: req.method,
      headers: req.headers,
      ...(req.method === 'POST' ? { body: Readable.toWeb(req), duplex: 'half' } : {}),
    })
    const response = await worker.fetch(request, {
      DB,
      BUCKET,
      SEAFLOW_WX_GATEWAY: process.env.SEAFLOW_WX_GATEWAY,
      SEAFLOW_REPORT: process.env.SEAFLOW_REPORT,
      SEAFLOW_GLM: process.env.SEAFLOW_GLM || process.env.ZHIPU_API_KEY,
    })
    res.writeHead(response.status, Object.fromEntries(response.headers))
    res.end(Buffer.from(await response.arrayBuffer()))
  } catch {
    res.writeHead(500).end()
  }
})
server.listen(port, '127.0.0.1', () => console.log('呈光 AI 1.5 本机试用 ' + origin))
