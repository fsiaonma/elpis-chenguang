import { requestService } from './service'
import { backupHeaders } from './access'
import { accountId, type Work, type LibraryData } from '../app/pages/library'
type SafeWork = Omit<Work, 'prompt' | 'ids' | 'count' | 'photoKeys' | 'archived'>
export type Wire = { shop: LibraryData['shop']; products: LibraryData['products']; works: SafeWork[] }
export type Remote = { rev: number; time: number; data: Wire | null; refs: string[]; same?: boolean }
export const hasContent = (data: LibraryData) =>
  !!(
    data.shop.name ||
    data.shop.qr ||
    data.shop.contact ||
    data.shop.tone !== undefined ||
    data.shop.watermark ||
    data.works.length ||
    data.products.length
  )
async function digest(value: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join('')
}
export async function encode(data: LibraryData) {
  const assets: Record<string, string> = {},
    known = new Map<string, string>()
  async function intern(s: string) {
    if (!s || s === '/sample.jpg') return s
    const hash = known.get(s) || (await digest(s))
    assets[hash] = s
    known.set(s, hash)
    return hash
  }
  const shop = { ...data.shop, qr: await intern(data.shop.qr) }
  const products = [],
    works: SafeWork[] = []
  for (const item of data.products) products.push({ ...item, image: await intern(item.image) })
  for (const w of data.works) {
    const { id, date, design, draft, productId, starred, capture } = w
    const shopSnapshot = w.shopSnapshot && { ...w.shopSnapshot, qr: await intern(w.shopSnapshot.qr) }
    works.push({
      id,
      date,
      design,
      draft,
      print: w.print ? await intern(w.print) : undefined,
      productId,
      starred,
      capture,
      shopSnapshot,
      image: await intern(w.image),
      thumb: await intern(w.thumb),
    })
  }
  return { data: JSON.parse(JSON.stringify({ shop, products, works })) as Wire, assets }
}
export class VaultError extends Error {
  constructor(public status: number) {
    super('sync')
  }
}
async function request(path: string, method = 'GET', body?: string, revision?: number) {
  if (!accountId) throw new VaultError(401)
  const ctl = new AbortController(),
    timer = setTimeout(() => ctl.abort(), 45000)
  try {
    const response = await requestService('/api/vault' + path, {
      method,
      signal: ctl.signal,
      body,
      cache: 'no-store',
      credentials: 'same-origin',
      redirect: 'error',
      headers: {
        'X-SF-Account': accountId,
        ...backupHeaders(),
        ...(revision ? { 'X-SF-Revision': String(revision) } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
    })
    if (!response.ok) throw new VaultError(response.status)
    return await response.text()
  } finally {
    clearTimeout(timer)
  }
}
export async function cloudState(rev?: number): Promise<Remote> {
  const remote = JSON.parse(await request('', 'GET', undefined, rev))
  if (!Number.isSafeInteger(remote.rev) || (!remote.same && !Array.isArray(remote.refs)))
    throw Error('invalid')
  return remote
}
export async function upload(remote: Remote, local: LibraryData) {
  const { assets, data } = await encode(local)
  const media = { ...assets }
  for (const k of remote.refs) delete media[k]
  const json = JSON.stringify({ base: remote.rev, data, media })
  if (new Blob([json]).size > 16 * 1024 * 1024) throw new VaultError(413)
  const res = JSON.parse(await request('', 'POST', json))
  return { ...res, data, refs: Object.keys(assets) } as Remote
}
export async function download(
  remote: Remote,
  local: LibraryData,
  progress: (n: number, total: number) => void,
) {
  if (!remote.data) throw Error('empty')
  const { assets } = await encode(local)
  const pending = remote.refs.filter((k) => !assets[k])
  let count = remote.refs.length - pending.length
  const fetchNext = async () => {
    while (pending.length) {
      const k = pending.pop()!
      if (!/^[0-9a-f]{64}$/.test(k)) throw Error('invalid')
      const uri = await request('/' + k)
      if (!/^data:image\/(jpeg|png);base64,/.test(uri) || (await digest(uri)) !== k) throw Error('invalid')
      assets[k] = uri
      progress(++count, remote.refs.length)
    }
  }
  await Promise.all(Array.from({ length: 4 }, () => fetchNext()))
  return materialize(remote.data, assets, local)
}
export function materialize(raw: Wire, assets: Record<string, string>, local: LibraryData): LibraryData {
  function image(k: string) {
    if (k === '' || k === '/sample.jpg') return k
    if (!Object.hasOwnProperty.call(assets, k)) throw Error('missing')
    return assets[k]
  }
  return {
    shop: { ...raw.shop, qr: image(raw.shop.qr) },
    products: raw.products.map((p) => ({ ...p, image: image(p.image) })),
    works: raw.works.map((w) => {
      const existing = local.works.find((v) => v.id === w.id)
      return {
        ...w,
        print: w.print ? image(w.print) : undefined,
        shopSnapshot: w.shopSnapshot && { ...w.shopSnapshot, qr: image(w.shopSnapshot.qr) },
        thumb: image(w.thumb),
        image: image(w.image),
        prompt: existing?.prompt || '',
        ids: existing?.ids || [],
        photoKeys: existing?.photoKeys || [],
        count: existing?.count || 1,
        archived: !w.capture && (!existing || existing.archived),
      }
    }),
  }
}
// Keep both edits on id collisions. Remap links to each device's own product.
export function combineLibraries(
  cloud: LibraryData,
  device: LibraryData,
  preferDevice: boolean,
): LibraryData {
  const result = structuredClone(cloud),
    links = new Map<string, string>()
  const uid = () => Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
  for (const product of device.products) {
    const existing = result.products.find((p) => p.id === product.id)
    if (!existing) result.products.push(product)
    else if (JSON.stringify(existing) !== JSON.stringify(product)) {
      const id = uid()
      links.set(product.id, id)
      result.products.push({ ...product, id })
    }
  }
  for (const w of device.works) {
    const existing = result.works.find((v) => v.id === w.id)
    const item = { ...w, productId: links.get(w.productId || '') || w.productId }
    if (!existing) result.works.push(item)
    else if (
      existing.productId !== item.productId ||
      existing.date !== w.date ||
      existing.image !== w.image ||
      existing.design !== w.design ||
      JSON.stringify(existing.draft) !== JSON.stringify(w.draft)
    )
      result.works.push({ ...item, id: uid() })
    else existing.starred = !!(existing.starred || w.starred)
  }
  result.works.sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
  if (preferDevice) result.shop = device.shop
  return result
}
