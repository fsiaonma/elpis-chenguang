import { storageKey, demo, appPath } from '../app/pages/runtime'
import { requestService } from './service'
// Public backup capabilities do not establish or change a Sites identity.
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const bytes = (s: string) => new TextEncoder().encode(s)
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (v) => v.toString(16).padStart(2, '0')).join('')
const hash = async (s: string) => hex(await crypto.subtle.digest('SHA-256', bytes(s)))
export const newCode = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (v) => alphabet[v & 31]).join('')
export const normalizeCode = (s: string) => s.toUpperCase().replace(/[\s-]/g, '')
export const displayCode = (s: string) => s.match(/.{1,4}/g)?.join('-') || ''
type Entry = { key: CryptoKey; kind: 'wx' | 'code'; id: string }
const root = typeof document !== 'undefined' ? document.documentElement.dataset : {}
export const wxOrigin = root.wx || ''
export const inWeChat = typeof navigator !== 'undefined' && /MicroMessenger/i.test(navigator.userAgent)
export let accessKind: Entry['kind'] | '' = ''
export let notice = ''
let proof = ''
export function backupHeaders(): Record<string, string> {
  return proof ? { 'X-SF-Backup': proof } : {}
}
async function vaultKey(key: CryptoKey) {
  return hex(await crypto.subtle.sign('HMAC', key, bytes('seaflow/backup/v1')))
}
function saved(value?: Entry | null): Promise<Entry | undefined> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(storageKey('seaflow-backup-v1'), 1)
    request.onupgradeneeded = () => request.result.createObjectStore('access')
    request.onerror = () => reject(Error('local'))
    request.onsuccess = () => {
      const db = request.result
      try {
        const tx = db.transaction('access', value === undefined ? 'readonly' : 'readwrite')
        const s = tx.objectStore('access')
        if (value === null) s.delete('active')
        else if (value) s.put(value, 'active')
        const get = s.get('active')
        tx.oncomplete = () => {
          db.close()
          resolve(get.result)
        }
        tx.onabort = () => {
          db.close()
          reject(Error('local'))
        }
      } catch (e) {
        db.close()
        reject(e)
      }
    }
  })
}
export async function openBackup(raw: string, action: 'new' | 'restore' | 'wx', importGuest = false) {
  const code = normalizeCode(raw)
  if (!/^[A-HJ-NP-Z2-9]{32}$/.test(code)) throw Error('format')
  const key = await crypto.subtle.importKey('raw', bytes(code), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ])
  const token = await vaultKey(key)
  const id = await hash('seaflow/backup/' + token)
  const abort = new AbortController(),
    timer = setTimeout(() => abort.abort(), 18000)
  try {
    const res = await requestService('/api/vault', {
      headers: { 'X-SF-Backup': token, 'X-SF-Account': id },
      cache: 'no-store',
      redirect: 'error',
      signal: abort.signal,
    })
    if (!res.ok) throw Error('network')
    const remote = await res.json()
    if (!Number.isSafeInteger(remote.rev)) throw Error('network')
    if (action === 'restore' && !remote.rev) throw Error('none')
    if (action === 'new' && remote.rev) throw Error('duplicate')
  } finally {
    clearTimeout(timer)
  }
  try {
    if (action === 'new')
      sessionStorage.setItem(storageKey('sf-init-backup'), id + (importGuest ? ':import' : ':start'))
    await saved({ key, id, kind: action === 'wx' ? 'wx' : 'code' })
  } catch {
    throw Error('storage')
  }
  goShop(action === 'wx')
}
function goShop(wx = false) {
  let via = ''
  try {
    if (wx) via = sessionStorage.getItem(storageKey('sf-wx-via')) || ''
    sessionStorage.removeItem(storageKey('sf-wx-via'))
  } catch {}
  history.replaceState(
    null,
    '',
    /^(group|moments|chat|store|share)$/.test(via) ? '/?via=' + via + '#shop' : appPath() + '#shop',
  )
  location.reload()
}
export function initialMode(id: string) {
  try {
    const action = sessionStorage.getItem(storageKey('sf-init-backup'))
    sessionStorage.removeItem(storageKey('sf-init-backup'))
    if (action === id + ':import') return 'import'
    if (action === id + ':start') return 'start'
  } catch {}
  return 'check'
}
export async function closeBackup() {
  try {
    sessionStorage.setItem('sf-wx-visited', '1')
  } catch {}
  await saved(null)
  goShop()
}
export async function startWx() {
  if (!wxOrigin || !inWeChat) throw Error('wx')
  const verifier = newCode() + newCode()
  sessionStorage.setItem('sf-wx-proof', verifier)
  sessionStorage.setItem('sf-wx-visited', '1')
  sessionStorage.setItem(storageKey('sf-wx-via'), new URLSearchParams(location.search).get('via') || '')
  location.assign(wxOrigin + '/start?challenge=' + (await hash(verifier)))
}
async function claimWx() {
  const ticket = location.hash.slice(4)
  history.replaceState(null, '', '/#shop')
  const verifier = sessionStorage.getItem('sf-wx-proof')
  sessionStorage.removeItem('sf-wx-proof')
  if (!verifier || !/^[0-9a-f]{64}$/.test(ticket)) throw Error('callback')
  const ctl = new AbortController(),
    timer = setTimeout(() => ctl.abort(), 15000)
  try {
    const res = await requestService(wxOrigin + '/claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticket, verifier }),
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      signal: ctl.signal,
    })
    if (!res.ok) throw Error('claim')
    await openBackup((await res.json()).key, 'wx')
  } finally {
    clearTimeout(timer)
  }
}
export async function prepare() {
  if (demo) {
    const query = new URLSearchParams(location.search)
    if (query.has('account')) {
      sessionStorage.setItem(storageKey('signed-in'), query.get('account') === 'demo' ? '1' : '0')
      history.replaceState(null, '', appPath() + '#shop')
    }
    if (sessionStorage.getItem(storageKey('signed-in')) === '1') {
      root.account = 'demo'
      root.label = 'Demo'
      return true
    }
  }
  if (wxOrigin && location.hash.startsWith('#wx=')) {
    try {
      await claimWx()
      return false
    } catch {
      notice = '微信授权未完成，请在微信里重新打开并重试。访客资料仍在本机。'
    }
  }
  try {
    const entry = await saved()
    if (entry) {
      const token = await vaultKey(entry.key)
      if (entry.id !== (await hash('seaflow/backup/' + token))) throw Error('invalid')
      proof = token
      accessKind = entry.kind
      root.account = entry.id
      root.label =
        (entry.kind === 'wx' ? '微信店铺' : '恢复码店铺') + ' · ' + entry.id.slice(0, 6).toUpperCase()
    }
    if (wxOrigin && inWeChat && !root.account && !notice) {
      const query = new URLSearchParams(location.search)
      const direct = query.get('login') === 'wx'
      const landing = !location.hash && !query.has('qa') && !query.has('merchant')
      try {
        if (direct || (landing && !sessionStorage.getItem('sf-wx-visited'))) {
          await startWx()
          return false
        }
      } catch {
        notice = '暂时无法打开微信授权，可以继续访客体验。'
      }
    }
    const active = root.account
    window.addEventListener('pageshow', async (e) => {
      if (e.persisted) return
      try {
        if ((await saved())?.id !== (accessKind ? active : undefined)) location.reload()
      } catch {}
    })
    document.addEventListener('visibilitychange', async () => {
      if (document.visibilityState !== 'visible') return
      try {
        if ((await saved())?.id !== (accessKind ? active : undefined)) location.reload()
      } catch {}
    })
  } catch {
    notice = '本机存储不可用，换机备份暂不可用。'
  }
  return true
}
