import { storageKey } from './runtime'
import type { State } from '../modules/sea/agent'
import type { PublicDraft } from '../modules/sea/marketing'
import type { Plan } from '../modules/sea/core'
export type Option = {
  draft: PublicDraft
  calc: Plan['calc']
  lines: { id: string; name: string; g: number }[]
}
export type Shop = { name: string; contact: string; qr: string; watermark: boolean; tone?: number }
export type Product = { id: string; name: string; spec: string; price: string; image: string }
export type Work = {
  print?: string
  archived?: boolean
  productId?: string
  shopSnapshot?: Shop
  starred?: boolean
  id: string
  date: string
  draft: PublicDraft
  design: number
  thumb: string
  prompt: string
  ids: string[]
  count: number
  image: string
  photoKeys: string[]
  capture?: {
    model?: string
    angle?: number
    spec: string
    price: string
    tone: number
    example: boolean
    ai: boolean
  }
}
export type PhotoMap = Record<string, string>
type Store = {
  products: Product[]
  shop: Shop
  photos: PhotoMap
  works: Work[]
  saved: Omit<State, 'messages' | 'change'>
}
export const accountId = typeof document === 'undefined' ? '' : document.documentElement.dataset.account || ''
const scoped = (key: string, guest = false) => (accountId && !guest ? accountId + ':' + key : key)
const token = () => Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
function changed(store: IDBObjectStore) {
  if (accountId) store.put(token(), scoped('change'))
}
function notifySync() {
  if (accountId) window.dispatchEvent(new Event('seaflow-save'))
}
let connection: Promise<IDBDatabase>
function db() {
  return (connection ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(storageKey('seaflow-local-v3'), 1)
    req.onupgradeneeded = () => req.result.createObjectStore('private')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  }))
}
export async function read<K extends keyof Store>(key: K): Promise<Store[K] | undefined> {
  const store = (await db()).transaction('private').objectStore('private')
  return new Promise((resolve, reject) => {
    const req = store.get(scoped(key))
    req.onsuccess = () => {
      try {
        resolve(key === 'works' ? (unpackHistory(req.result) as Store[K]) : req.result)
      } catch (e) {
        reject(e)
      }
    }
    req.onerror = () => reject(req.error)
  })
}
export async function write<K extends keyof Store>(key: K, value: Store[K]) {
  const tx = (await db()).transaction('private', 'readwrite')
  tx.objectStore('private').put(JSON.parse(JSON.stringify(value)), scoped(key))
  if (key === 'shop') changed(tx.objectStore('private'))
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => {
      resolve()
      if (key === 'shop') notifySync()
    }
    tx.onabort = () => reject(tx.error)
  })
}
export async function clear() {
  const tx = (await db()).transaction('private', 'readwrite')
  const store = tx.objectStore('private')
  for (const key of ['shop', 'products', 'works', 'photos', 'saved', 'change', 'sync'])
    store.delete(scoped(key))
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
  })
}
export async function photo(file: File, qr = false) {
  if (!/^image\/(jpeg|jpg|png|webp|heic|heif)$/i.test(file.type) || file.size > 20 * 1024 * 1024)
    throw Error('请选择 20 MB 以内的 JPG、PNG、WebP 或手机支持的 HEIC')
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const scale = Math.min(1, (qr ? 500 : 1600) / Math.max(image.width, image.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.width * scale))
    canvas.height = Math.max(1, Math.round(image.height * scale))
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL(qr ? 'image/png' : 'image/jpeg', 0.92)
  } finally {
    URL.revokeObjectURL(url)
  }
}

// Merge against the latest records in a single transaction. A failed write never leaves a half-saved pair.
export type LibraryChange = (data: { products: Product[]; works: Work[] }) => void
export async function reviseLibrary(change: LibraryChange) {
  const connection = await db()
  return new Promise<{ products: Product[]; works: Work[] }>((resolve, reject) => {
    const tx = connection.transaction('private', 'readwrite')
    const store = tx.objectStore('private')
    const goods = store.get(scoped('products')),
      history = store.get(scoped('works'))
    let result: { products: Product[]; works: Work[] }
    tx.onabort = () => reject(tx.error)
    tx.oncomplete = () => {
      resolve(result)
      notifySync()
    }
    history.onsuccess = () => {
      try {
        result = { products: goods.result || [], works: unpackHistory(history.result) }
        change(result)
        store.put(result.products, scoped('products'))
        store.put(packHistory(result.works), scoped('works'))
        changed(store)
      } catch (e) {
        tx.abort()
        reject(e)
      }
    }
  })
}

// Compact only the history record. Products have independent lifetimes. V0.8 stored Work[] directly.
type PackedHistory = { version: 9; media: string[]; items: Work[] }
export function packHistory(works: Work[]): PackedHistory {
  const parts = new Map<string, number>()
  function intern(value: string) {
    if (!parts.has(value)) parts.set(value, parts.size)
    return String(parts.get(value))
  }
  const items = works.map((w) => {
    const item = { ...w, image: intern(w.image) }
    if (w.shopSnapshot) item.shopSnapshot = { ...w.shopSnapshot, qr: intern(w.shopSnapshot.qr) }
    return item
  })
  return { version: 9, media: Array.from(parts.keys()), items }
}
export function unpackHistory(data?: PackedHistory | Work[]): Work[] {
  if (!data || Array.isArray(data)) return data || []
  if (data.version !== 9) throw Error('不支持的历史格式')
  const media = (i: string) => {
    const value = data.media[Number(i)]
    if (typeof value !== 'string') throw Error('历史图片缺失')
    return value
  }
  return data.items.map((w) => {
    const item = { ...w, image: media(w.image) }
    if (w.shopSnapshot) item.shopSnapshot = { ...w.shopSnapshot, qr: media(w.shopSnapshot.qr) }
    return item
  })
}

export type LibraryData = { shop: Shop; products: Product[]; works: Work[] }
export type SyncMark = {
  rev: number
  time: number
  enabled: boolean
  clean: string
  tag: string
  imported?: boolean
}
export type LibraryFrame = { data: LibraryData; mark: SyncMark; change: string }
export async function readFrame(guest = false) {
  const store = (await db()).transaction('private').objectStore('private')
  const get = (key: string) => store.get(scoped(key, guest))
  const shop = get('shop'),
    products = get('products'),
    works = get('works'),
    change = get('change'),
    sync = get('sync')
  return new Promise<LibraryFrame>((resolve, reject) => {
    store.transaction.onabort = () => reject(Error('storage'))
    sync.onsuccess = () => {
      try {
        resolve({
          data: {
            shop: shop.result || { name: '', contact: '', qr: '', watermark: false },
            products: products.result || [],
            works: unpackHistory(works.result),
          },
          change: change.result || '',
          mark: sync.result || { rev: 0, time: 0, enabled: false, clean: '', tag: '' },
        })
      } catch (e) {
        reject(e)
      }
    }
  })
}
// Do not overwrite a save from another tab or a change made during the network request.
export async function settleFrame(previous: LibraryFrame, mark: SyncMark, replacement?: LibraryData) {
  if (!accountId) throw Error('no identity')
  const tx = (await db()).transaction('private', 'readwrite'),
    store = tx.objectStore('private')
  return new Promise<void>((resolve, reject) => {
    const change = store.get(scoped('change')),
      sync = store.get(scoped('sync'))
    tx.onabort = () => reject(Error('storage'))
    tx.oncomplete = () => resolve()
    sync.onsuccess = () => {
      if (
        (sync.result?.tag || '') !== previous.mark.tag ||
        (replacement && (change.result || '') !== previous.change)
      ) {
        reject(Error('concurrent'))
        tx.abort()
        return
      }
      try {
        if (replacement) {
          store.put(replacement.shop, scoped('shop'))
          store.put(replacement.products, scoped('products'))
          store.put(packHistory(replacement.works), scoped('works'))
        }
        store.put({ ...mark, tag: token() }, scoped('sync'))
      } catch (e) {
        reject(e)
        tx.abort()
      }
    }
  })
}
