// A browser-only stand-in for the vault and trial endpoints. No HTTP fallback.
import { storageKey } from '../../app/pages/runtime'
import type { Remote } from '../sync'
type Snapshot = Remote & { media: Record<string, string> }

function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(storageKey('demo-vault'), 1)
    request.onupgradeneeded = () => request.result.createObjectStore('snapshots')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}
function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })
}
export async function requestService(path: string, options: RequestInit) {
  if (path === '/api/journey' || path === '/api/trial') return json({ ok: true })
  const owner = new Headers(options.headers).get('X-SF-Account')
  if (!owner || !/^\/api\/vault(\/|$)/.test(path)) return json({}, 404)
  const db = await open()
  try {
    return await new Promise<Response>((resolve, reject) => {
      const tx = db.transaction('snapshots', 'readwrite')
      const store = tx.objectStore('snapshots')
      const read = store.get(owner)
      let reply: Response
      read.onsuccess = () => {
        const previous: Snapshot = read.result ?? { rev: 0, time: 0, data: null, refs: [], media: {} }
        const { media, ...state } = previous
        if (options.method === 'POST') {
          const patch = JSON.parse(String(options.body))
          if (patch.base !== state.rev) {
            reply = json({}, 409)
            return
          }
          const images = { ...media, ...patch.media }
          const refs = new Set<string>()
          JSON.stringify(patch.data, (_, value) => {
            if (typeof value === 'string' && Object.hasOwn(images, value)) refs.add(value)
            return value
          })
          const next = { time: Date.now(), rev: state.rev + 1, data: patch.data, refs: Array.from(refs) }
          store.put({ ...next, media: Object.fromEntries(next.refs.map((k) => [k, images[k]])) }, owner)
          reply = json({ rev: next.rev, time: next.time })
        } else if (path === '/api/vault') reply = json(state)
        else {
          const key = path.slice('/api/vault/'.length)
          reply = Object.hasOwn(media, key) ? new Response(media[key]) : json({}, 404)
        }
      }
      tx.oncomplete = () => resolve(reply)
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}
