// Single instance behind an HTTPS reverse proxy. Do not log request URLs or bodies.
import { createServer } from 'node:http'
import { createGateway } from './gateway.mjs'
const origin = process.env.SEAFLOW_WX_GATEWAY
const handle = createGateway({
  origin,
  site: new URL(process.env.CHENGUANG_ORIGIN || 'https://seaflow-h5.active-moth-0679.chatgpt.site').origin,
  appId: process.env.WX_APP_ID,
  appSecret: process.env.WX_APP_SECRET,
  rootKey: process.env.WX_BACKUP_ROOT,
  verification: process.env.WX_VERIFY_TEXT,
  verifyFile: process.env.WX_VERIFY_FILE,
})
createServer(async (req, res) => {
  try {
    if (req.headers.host !== new URL(origin).host || !req.url.startsWith('/') || req.url.startsWith('//'))
      return res.writeHead(400).end()
    let body = ''
    for await (const chunk of req) {
      body += chunk.toString()
      if (body.length > 1024) return res.writeHead(413).end()
    }
    const response = await handle(
      new Request(origin + req.url, { method: req.method, headers: req.headers, body: body || undefined }),
    )
    res.writeHead(response.status, Object.fromEntries(response.headers))
    res.end(Buffer.from(await response.arrayBuffer()))
  } catch {
    res.writeHead(400).end()
  }
}).listen(Number(process.env.WX_PORT || 9042), '127.0.0.1', () => console.log('呈光 AI 公众号授权服务已启动'))
