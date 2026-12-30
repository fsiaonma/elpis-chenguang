import { storageKey, demo } from '../app/pages/runtime'
import { requestService } from './service'
import { ref } from 'vue'
import { visionNames } from './ai/compose'
import channels from './channels.json'
const qa = new URLSearchParams(location.search).get('qa') === '1'
const slot = storageKey('sf-feedback-v8') + (qa ? '-qa' : '')
function randomId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, '0')).join(
    '',
  )
}
let enabledAt = Date.now()
function readPref() {
  try {
    const entry = JSON.parse(localStorage.getItem(slot) || 'null')
    if (entry && /^[a-f0-9]{32}$/.test(entry.visitor) && Date.now() - entry.time < 30 * 86400000) {
      enabledAt = entry.time
      return entry.visitor as string
    }
  } catch {}
  return ''
}
export const visitor = ref(readPref())
export const status = ref('')
export const message = ref('')
type Snapshot = {
  trial: string
  rev: number
  scope: string
  mode: string
  guess: number
  verdict: string
  changed: number
  made: number
  copied: number
  opened: number
  art: string
  words: string
  intent: string
  reason: string
}
export const trial = ref<Snapshot>()
let sequence = 0,
  prior = ''
const tag = new URLSearchParams(location.search).get('via')
const channel = channels.find((c) => c.id === tag)?.id || 'direct'
type Kind = 'entry' | 'demo' | 'photo' | 'reuse'
let flow = '',
  kind: Kind = 'entry',
  highest = 0
const pending = new Map<string, { step: number; kind: Kind }>()
export const waiting = ref(false)
function stopJourney() {
  pending.clear()
  waiting.value = false
  flow = ''
}
function start(kindOf: Kind) {
  kind = kindOf
  highest = kind === 'entry' ? 0 : kind === 'reuse' ? 4 : 1
  flow = randomId()
  reach(highest)
}
export function arrive() {
  if (visitor.value) start('entry')
}
export function startReuse() {
  forgetTrial()
  start('reuse')
}
export function reuseStep(step: 5 | 6) {
  if (kind === 'reuse' && step > highest) reach(step)
}
export function startPhoto(demo: boolean) {
  start(demo ? 'demo' : 'photo')
}
export function reach(step: number) {
  if (!flow || step < highest) return
  highest = step
  if (!visitor.value) return
  const snapshot = { step, kind }
  pending.set(flow, snapshot)
  void transmit(flow, snapshot)
}
async function transmit(id: string, snapshot: { step: number; kind: Kind }, retry = true) {
  if (!visitor.value || pending.get(id) !== snapshot) return
  if (Date.now() - enabledAt >= 30 * 86400000) {
    visitor.value = ''
    stopJourney()
    return
  }
  const ctl = new AbortController(),
    timer = window.setTimeout(() => ctl.abort(), 8000)
  try {
    const r = await requestService('/api/journey', {
      method: 'POST',
      credentials: 'omit',
      redirect: 'error',
      signal: ctl.signal,
      keepalive: true,
      headers: { 'Content-Type': 'application/json', 'X-Seaflow': '7' },
      body: JSON.stringify({
        visitor: visitor.value,
        flow: id,
        qa: Number(qa),
        channel,
        kind: snapshot.kind,
        step: snapshot.step,
      }),
    })
    if (!r.ok || !(await r.json()).ok) throw Error()
    if (pending.get(id) === snapshot) pending.delete(id)
    if (!pending.size) waiting.value = false
  } catch {
    if (pending.get(id) !== snapshot) return
    if (retry) window.setTimeout(() => transmit(id, snapshot, false), 1600)
    else waiting.value = true
  } finally {
    clearTimeout(timer)
  }
}
export function retrySteps() {
  waiting.value = false
  for (const [id, snapshot] of pending) void transmit(id, snapshot, false)
}
window.addEventListener('online', retrySteps)
window.addEventListener('storage', (e) => {
  if ((e.key === slot || !e.key) && visitor.value !== readPref()) {
    stopJourney()
    visitor.value = ''
    sequence++
    status.value = ''
  }
})

export function forgetTrial() {
  flow = ''
  sequence++
  trial.value = undefined
  status.value = message.value = ''
  prior = ''
}
export function recordScan(demo: boolean, online: boolean, guess: string, conflict: boolean) {
  const index = conflict ? -2 : visionNames.indexOf(guess)
  prior = guess
  const old = trial.value
  trial.value = {
    trial: old?.trial || randomId(),
    rev: old?.rev || 0,
    scope: qa ? 'qa' : demo ? 'demo' : 'photo',
    mode: online ? 'cloud' : 'local',
    guess: index,
    verdict: '',
    changed: 0,
    made: 0,
    copied: 0,
    opened: 0,
    art: '',
    words: '',
    intent: '',
    reason: '',
  }
  sync()
}
export function noteResult(name: string) {
  const t = trial.value
  if (!t) return
  if (!t.made) {
    t.changed = Number(t.guess >= 0 && name !== prior)
    t.made = 1
    reach(5)
    sync()
  }
}
export function noteUse(event: 'opened' | 'copied') {
  const t = trial.value
  if (!t?.made || t[event]) return
  t[event] = 1
  sync()
}
export function enableStats(home = false) {
  if (visitor.value) {
    const previous = kind,
      step = highest
    stopJourney()
    if (trial.value) {
      kind = previous
      highest = step
      flow = randomId()
    }
    visitor.value = ''
    sequence++
    if (trial.value) {
      const t = trial.value
      t.trial = randomId()
      t.rev = 0
      t.verdict = t.art = t.words = t.intent = t.reason = ''
    }
    try {
      localStorage.removeItem(slot)
    } catch {}
    status.value = ''
    message.value = '已停止统计，之前提交的记录仍会计入。'
  } else {
    visitor.value = randomId()
    enabledAt = Date.now()
    try {
      localStorage.setItem(slot, JSON.stringify({ visitor: visitor.value, time: Date.now() }))
      message.value = ''
    } catch {
      message.value = '本次选择仅当前页面有效'
    }
    if (home) {
      const id = randomId(),
        entry = { kind: 'entry' as Kind, step: 0 }
      pending.set(id, entry)
      void transmit(id, entry)
    } else {
      if (trial.value && flow) reach(highest)
      else start('entry')
      sync()
    }
  }
}
export function vote(field: 'verdict' | 'art' | 'words' | 'intent' | 'reason', value: string) {
  const t = trial.value
  if (!t || !visitor.value) return
  t[field] = t[field] === value ? '' : value
  if (field === 'intent' && !['edit', 'no'].includes(t.intent)) t.reason = ''
  sync(true)
}
export async function sync(explicit = false) {
  if (Date.now() - enabledAt >= 30 * 86400000) {
    visitor.value = ''
    stopJourney()
    return
  }
  const t = trial.value
  if (!t || !visitor.value) return
  const current = ++sequence
  t.rev++
  status.value = '提交中…'
  const ctl = new AbortController()
  const timer = window.setTimeout(() => ctl.abort(), 8500)
  try {
    const r = await requestService('/api/trial', {
      method: 'POST',
      credentials: 'omit',
      redirect: 'error',
      keepalive: true,
      signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', 'X-Seaflow': '7' },
      body: JSON.stringify({ ...t, visitor: visitor.value }),
    })
    if (!r.ok || !(await r.json()).ok) throw Error()
    if (current === sequence) status.value = explicit ? '反馈已更新' : '已同步'
  } catch {
    if (current === sequence) status.value = '未提交'
  } finally {
    clearTimeout(timer)
  }
}
