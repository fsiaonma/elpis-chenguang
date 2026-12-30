import { api } from './api.mjs'
import { metrics } from './metrics.mjs'
import { vault, merchantIdentity } from './vault.mjs'
const files = /* STATIC_MAP */ {}
function decode(data) {
  const raw = atob(data),
    bytes = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  return bytes
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname === '/api/vault' || url.pathname.startsWith('/api/vault/')) return vault(request, env)
    if (['/api/trial', '/api/report', '/api/journey', '/api/growth'].includes(url.pathname))
      return metrics(request, env)
    if (url.pathname.startsWith('/api/')) return api(request, env)
    if (!['GET', 'HEAD'].includes(request.method)) return new Response('', { status: 405 })
    let key
    try {
      key = decodeURIComponent(url.pathname)
    } catch {
      return new Response('', { status: 400 })
    }
    const entry = files[['/', '/report', '/report/'].includes(key) ? '/index.html' : key]
    // During a rollout an older no-store page may request the previous entry
    // chunk on a newer node. Only redirect known entry types, never arbitrary files.
    if (!entry) {
      const chunk = key.match(/^\/assets\/(index|main)-[a-zA-Z0-9_-]{8}\.js$/)
      if (chunk) {
        const current = Object.keys(files).find(
          (path) => path.startsWith('/assets/' + chunk[1] + '-') && path.endsWith('.js'),
        )
        if (current)
          return new Response(null, {
            status: 307,
            headers: { Location: current, 'Cache-Control': 'no-store' },
          })
      }
      return new Response('Not found', { status: 404 })
    }
    const [type, data] = entry
    let body = request.method === 'HEAD' ? null : decode(data)
    if (body && type.startsWith('text/html') && key === '/') {
      // Optional, fixed public origin of the independent official-account service.
      const wx = env.SEAFLOW_WX_GATEWAY
      if (typeof wx === 'string' && /^https:\/\/[a-z0-9.-]+[a-z0-9]$/.test(wx)) {
        body = new TextDecoder().decode(body).replace('<html ', () => '<html data-wx="' + wx + '" ')
      }
      const actor = await merchantIdentity(request.headers)
      if (actor)
        body = (typeof body === 'string' ? body : new TextDecoder().decode(body)).replace(
          '<html ',
          () => '<html data-account="' + actor.id + '" data-label="' + actor.label + '" ',
        )
    }
    if (body && type.startsWith('text/html') && env.SEAFLOW_GLM)
      body = (typeof body === 'string' ? body : new TextDecoder().decode(body)).replace(
        'data-cloud="off"',
        'data-cloud="on"',
      )
    return new Response(body, {
      headers: {
        'Content-Type': type,
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Cache-Control': type.startsWith('text/html')
          ? 'no-store'
          : key.startsWith('/assets/')
            ? 'public, max-age=31536000, immutable'
            : 'public, max-age=3600',
      },
    })
  },
}
