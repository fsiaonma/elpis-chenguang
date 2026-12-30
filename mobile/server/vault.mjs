// Only the identity installed by Sites dispatch may select a merchant partition.
export async function mediaHash(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(bytes), (v) => v.toString(16).padStart(2, '0')).join('')
}
export async function merchantIdentity(headers) {
  const id = headers.get('oai-authenticated-user-id'),
    email = headers.get('oai-authenticated-user-email')
  if (!id || !email) return null
  return {
    id: await mediaHash('seaflow/merchant/' + id),
    label: encodeURIComponent(email.replace(/^(.).*?@/, '$1***@')).replaceAll("'", '%27'),
  }
}
const vaultHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Resource-Policy': 'same-origin',
}
const vaultRes = (data, status = 200) => Response.json(data, { headers: vaultHeaders, status })
const badVault = (status) => vaultRes({ error: status }, status)
const MB = 1024 * 1024
const isDigest = (s) => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s)
function inspectLibrary(data) {
  const required = (ok) => {
    if (!ok) throw Error('invalid')
  }
  function shape(obj, keys) {
    required(
      obj &&
        typeof obj === 'object' &&
        !Array.isArray(obj) &&
        Object.keys(obj).every((k) => keys.split(' ').includes(k)),
    )
  }
  const str = (s, n = 100) => required(typeof s === 'string' && s.length <= n)
  const num = (v, max) => required(Number.isSafeInteger(v) && v >= 0 && v <= max)
  const bool = (v) => required(typeof v === 'boolean')
  const ids = (list, max) => {
    required(Array.isArray(list) && list.length <= max)
    const seen = new Set()
    for (const v of list) {
      str(v.id)
      required(v.id && !seen.has(v.id))
      seen.add(v.id)
    }
  }
  const refs = new Set()
  function asset(key, optional = false) {
    if (optional && key === '') return
    required(isDigest(key))
    refs.add(key)
  }
  function shop(s) {
    shape(s, 'name contact qr watermark tone')
    str(s.name, 64)
    str(s.contact, 128)
    asset(s.qr, true)
    bool(s.watermark)
    if (s.tone !== undefined) num(s.tone, 2)
  }
  shape(data, 'shop products works')
  shop(data.shop)
  ids(data.products, 250)
  ids(data.works, 600)
  for (const p of data.products) {
    shape(p, 'id name spec price image')
    str(p.name, 30)
    str(p.spec, 40)
    str(p.price, 20)
    asset(p.image)
  }
  for (const w of data.works) {
    shape(w, 'id date draft design thumb image print capture shopSnapshot productId starred')
    str(w.date, 40)
    required(Number.isFinite(Date.parse(w.date)))
    num(w.design, 5)
    asset(w.thumb)
    if (w.print) asset(w.print)
    if (w.image !== '/sample.jpg') asset(w.image, !w.capture)
    if (w.shopSnapshot) shop(w.shopSnapshot)
    if (w.starred !== undefined) bool(w.starred)
    if (w.productId !== undefined) str(w.productId)
    if (w.capture) {
      const c = w.capture
      shape(c, 'model angle spec price tone example ai')
      if (c.model !== undefined) str(c.model)
      if (c.angle !== undefined) num(c.angle, 2)
      num(c.tone, 2)
      bool(c.ai)
      bool(c.example)
      str(c.spec, 40)
      str(c.price, 20)
    }
    const d = w.draft
    shape(d, 'title subtitle items amount delivery pack moments group photoCard')
    for (const k of ['title', 'subtitle', 'delivery', 'pack', 'moments', 'group']) str(d[k], 4000)
    num(d.amount, 1000000000)
    required(Array.isArray(d.items) && d.items.length <= 16)
    for (const row of d.items) {
      shape(row, 'name g')
      str(row.name)
      num(row.g, 100000000)
    }
    if (d.photoCard) {
      shape(d.photoCard, 'edition spec example ai')
      if (d.photoCard.edition !== undefined) num(d.photoCard.edition, 10)
      str(d.photoCard.spec)
      bool(d.photoCard.example)
      bool(d.photoCard.ai)
    }
  }
  return refs
}
async function vaultInput(request) {
  const max = 16 * MB
  if (Number(request.headers.get('Content-Length')) > max) throw RangeError()
  const reader = request.body.getReader(),
    decoder = new TextDecoder('utf-8', { fatal: true })
  let size = 0,
    text = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > max) {
      await reader.cancel()
      throw RangeError()
    }
    text += decoder.decode(value, { stream: true })
  }
  return JSON.parse(text + decoder.decode())
}
const writesPerMinute = new Map()
async function discardObjects(bucket, keys) {
  for (const key of keys)
    try {
      await bucket.delete(key)
    } catch {}
}
export async function vault(request, env) {
  const proof = request.headers.get('X-SF-Backup')
  // A backup capability only selects its own library. It is never a Sites identity.
  if (proof !== null && !isDigest(proof)) return badVault(401)
  const actor = proof
    ? { id: await mediaHash('seaflow/backup/' + proof) }
    : await merchantIdentity(request.headers)
  if (!actor) return badVault(401)
  const { id } = actor,
    url = new URL(request.url),
    method = request.method
  if (request.headers.get('X-SF-Account') !== id) return badVault(403)
  if (method !== 'GET' && method !== 'POST') return badVault(405)
  const file = url.pathname.slice('/api/vault/'.length)
  if (url.pathname !== '/api/vault' && (!isDigest(file) || method !== 'GET')) return badVault(404)
  if (method === 'POST') {
    if (
      request.headers.get('origin') !== url.origin ||
      request.headers.get('Content-Type') !== 'application/json'
    )
      return badVault(403)
    const minute = Math.floor(Date.now() / 60000)
    if (writesPerMinute.get('at') !== minute) {
      writesPerMinute.clear()
      writesPerMinute.set('at', minute)
    }
    const n = writesPerMinute.get(id) || 0
    if (n >= 40) return badVault(429)
    writesPerMinute.set(id, n + 1)
  }
  try {
    if (!env.BUCKET || !env.DB) return badVault(503)
    const row = (
      await env.DB.prepare('SELECT revision,updated,manifest FROM merchant_libraries WHERE owner=?')
        .bind(id)
        .all()
    ).results[0]
    const rev = row?.revision || 0,
      time = row?.updated || 0
    const { data, assets } = row ? JSON.parse(row.manifest) : { data: null, assets: {} }
    if (method === 'GET') {
      if (file) {
        if (!assets[file]) return badVault(404)
        const blob = await env.BUCKET.get(id + '/' + assets[file].key)
        if (!blob) return badVault(503)
        return new Response(blob.body, {
          headers: { ...vaultHeaders, 'Content-Type': 'text/plain;charset=utf-8' },
        })
      }
      if (rev && request.headers.get('X-SF-Revision') === String(rev))
        return vaultRes({ rev, time, same: true })
      return vaultRes({ rev, time, data, refs: Object.keys(assets) })
    }
    let incoming, refs, uploads
    try {
      incoming = await vaultInput(request)
      if (
        !incoming ||
        Object.keys(incoming).sort().join() !== 'base,data,media' ||
        !Number.isSafeInteger(incoming.base)
      )
        return badVault(400)
      if (incoming.base !== rev) return badVault(409)
      refs = inspectLibrary(incoming.data)
      const media = incoming.media
      if (!media || typeof media !== 'object' || Array.isArray(media)) return badVault(400)
      uploads = Object.keys(media)
      if (uploads.length > 120) return badVault(413)
      if (uploads.some((k) => !refs.has(k) || assets[k])) return badVault(400)
      for (const k of refs) if (!assets[k] && !Object.hasOwn(media, k)) return badVault(400)
      for (const k of uploads) {
        const s = media[k]
        if (
          typeof s !== 'string' ||
          s.length > 6 * MB ||
          !/^data:image\/(?:jpeg;base64,\/9j\/|png;base64,iVBORw0KGgo)[A-Za-z0-9+/]+=*$/.test(s) ||
          (await mediaHash(s)) !== k
        )
          return badVault(400)
      }
    } catch (e) {
      return badVault(e instanceof RangeError ? 413 : 400)
    }
    if (proof && !rev) {
      const hour = Math.floor(Date.now() / 3600000)
      const ip = request.headers.get('cf-connecting-ip')
      const limits = [['all', 120]]
      if (ip) limits.push([await mediaHash(hour + ':' + ip), 10])
      await env.DB.prepare('DELETE FROM backup_limits WHERE expires<=?').bind(hour).run()
      for (const [slot, max] of limits) {
        const q = await env.DB.prepare(
          'INSERT INTO backup_limits(slot,expires,used) VALUES(?,?,1) ON CONFLICT(slot) DO UPDATE SET used=used+1 WHERE used<? RETURNING used',
        )
          .bind(hour + ':' + slot, hour + 1, max)
          .all()
        if (!q.results.length) return badVault(429)
      }
    }
    const next = {}
    let bytes = 0
    for (const hash of refs) {
      const info = assets[hash] || { key: crypto.randomUUID(), size: incoming.media[hash].length }
      next[hash] = info
      bytes += info.size
    }
    const manifest = JSON.stringify({ data: incoming.data, assets: next })
    if (bytes > 48 * MB || new TextEncoder().encode(manifest).length > 900000) return badVault(413)
    const created = []
    try {
      for (const k of uploads) {
        const path = id + '/' + next[k].key
        await env.BUCKET.put(path, incoming.media[k])
        created.push(path)
      }
    } catch {
      await discardObjects(env.BUCKET, created)
      return badVault(503)
    }
    // Commit only after all files exist. Never remove uploaded files on ambiguous database failure.
    const now = Date.now()
    const sql =
      rev === 0
        ? 'INSERT INTO merchant_libraries(owner,revision,updated,manifest) VALUES (?,1,?,?) ON CONFLICT(owner) DO NOTHING RETURNING revision'
        : 'UPDATE merchant_libraries SET revision=revision+1,updated=?,manifest=? WHERE owner=? AND revision=? RETURNING revision'
    const result = await env.DB.prepare(sql)
      .bind(...(rev ? [now, manifest, id, rev] : [id, now, manifest]))
      .all()
    if (!result.results.length) {
      await discardObjects(env.BUCKET, created)
      return badVault(409)
    }
    await discardObjects(
      env.BUCKET,
      Object.keys(assets)
        .filter((k) => !next[k])
        .map((k) => id + '/' + assets[k].key),
    )
    return vaultRes({ rev: rev + 1, time: now })
  } catch {
    return badVault(503)
  }
}
