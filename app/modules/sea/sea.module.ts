import { Module, Controller, Post, Body, Headers, Header, ForbiddenException } from '@nestjs/common'
import { ModuleRef } from '@nestjs/core'
import { randomUUID, randomBytes } from 'node:crypto'
import { LangGraphOrchestratorService } from '@fsiaonma/elpis'
import { z } from 'zod'
import {
  checkLot,
  customer,
  seed,
  example,
  defaults,
  extract,
  merge,
  lotSchema,
  settings,
  query,
} from './core'
import { State, compute, configured, cloud, run } from './agent'
type Session = {
  scope: string
  version: number
  updated: number
  state: State
  past: State[]
  busy?: boolean
}
const sessions = new Map<string, Session>()
function initial(): State {
  return {
    lots: structuredClone(seed),
    q: merge({}, extract(example, seed)),
    c: { ...defaults },
    pins: {},
    messages: [example],
    skip: [],
    synthetic: true,
  }
}
const command = z
  .object({
    action: z.enum([
      'read',
      'restore',
      'campaign',
      'ask',
      'parse',
      'undo',
      'new',
      'demo',
      'lots',
      'config',
      'lock',
      'swap',
      'resetPins',
      'sampleStock',
    ]),
    version: z.number().int().optional(),
    text: z.string().trim().min(1).max(3000).optional(),
    online: z.boolean().optional(),
    lots: z.array(lotSchema).max(16).optional(),
    c: settings.optional(),
    sale: z.number().int().positive().max(10000000).nullable().optional(),
    ids: z.array(z.string().max(24)).max(16).optional(),
    count: z.number().int().positive().max(5000).optional(),
    saved: z
      .object({
        lots: z.array(lotSchema).max(16),
        c: settings,
        q: query,
        pins: z.record(z.string().max(24), z.number().int().positive().max(100000)),
        skip: z.array(z.string().max(24)).max(16),
        sale: z.number().int().positive().max(10000000).optional(),
        synthetic: z.boolean(),
      })
      .strict()
      .optional(),
    id: z.string().max(24).optional(),
    other: z.string().max(24).optional(),
    g: z.number().int().positive().max(100000).optional(),
  })
  .strict()
// Suggestions are checked separately and require an explicit new merchant instruction.
function alternatives(s: State) {
  const qty = s.q.qty
  const choices = new Set<string>()
  if (!qty || !s.q.budget || s.q.question) return []
  for (const [name, g] of Object.entries(s.q.weights || {})) {
    for (const lot of s.lots.filter((l) => l.name === name && g * qty > l.stock)) {
      const count = Math.floor(lot.stock / g)
      const less = Math.floor(lot.stock / qty / lot.step) * lot.step
      if (count > 0 && compute({ ...s, q: { ...s.q, qty: count } }).plans.length)
        choices.add('改为 ' + count + ' 盒')
      if (less > 0 && compute({ ...s, q: merge(s.q, { weights: { [name]: less } }) }).plans.length)
        choices.add(name + '每盒改为 ' + less + ' 克')
    }
  }
  return [...choices].slice(0, 3)
}
function view(session: Session, result = compute(session.state)) {
  const s = session.state
  return {
    state: s,
    alternatives: result.plans.length ? [] : alternatives(s),
    version: session.version,
    configured: configured(),
    provider: cloud() ? 'cloud' : configured() ? 'local' : 'off',
    undo: session.past.length > 0,
    reason: result.reason,
    plans: result.plans.map((p) => ({ ...p, preview: customer(p, s.q, s.c) })),
  }
}
const ok = (data: unknown) => ({ success: true, data })
const error = (error: string) => ok({ error })
@Controller('api/sea')
export class SeaController {
  constructor(private readonly ref: ModuleRef) {}
  @Post('open')
  @Header('Cache-Control', 'private, no-store')
  open() {
    for (const [k, s] of sessions) if (s.updated < Date.now() - 86400000) sessions.delete(k)
    if (sessions.size >= 200) return error('会话数已达上限')
    const key = randomBytes(32).toString('hex')
    const s = { scope: randomUUID(), version: 0, updated: Date.now(), state: initial(), past: [] }
    sessions.set(key, s)
    return ok({ ...view(s), key })
  }
  @Post('work')
  @Header('Cache-Control', 'private, no-store')
  async work(@Headers('x-sea-session') key: string, @Body() body: unknown) {
    const session = sessions.get(key)
    if (!session || session.updated < Date.now() - 86400000) throw new ForbiddenException()
    const parsed = command.safeParse(body)
    if (!parsed.success) return error('字段或数值有误，请检查金额、单位和数量')
    const d = parsed.data
    if (d.action === 'read') return ok(view(session))
    if (session.busy || d.version !== session.version) return error('工作区已更新，请刷新后重试')
    session.busy = true
    try {
      let s = structuredClone(session.state),
        computed: ReturnType<typeof compute> | undefined
      delete s.change
      switch (d.action) {
        case 'restore': {
          const snap = d.saved
          if (
            session.version !== 0 ||
            !snap ||
            snap.lots.some((l) => checkLot(l).length) ||
            new Set(snap.lots.map((l) => l.id)).size !== snap.lots.length
          )
            return error('本地存档校验失败')
          s = {
            ...snap,
            messages: [],
            synthetic:
              snap.synthetic &&
              snap.lots.length === seed.length &&
              snap.lots.every((l, i) => l.id === seed[i].id && l.name === seed[i].name),
          }
          break
        }
        case 'campaign':
        case 'ask':
        case 'parse': {
          if (!d.text) return error('请先粘贴原话')
          const res = await run(
            this.ref.get(LangGraphOrchestratorService, { strict: false }),
            session.scope,
            {
              kind: d.action,
              online: !!d.online,
              text: d.text,
              state: s,
              ids: d.ids,
              amount: d.sale ?? undefined,
              count: d.count,
            },
          )
          if (res.error) return error(res.error)
          if (d.action === 'campaign')
            return ok({
              brief: res.brief,
              generated: res.generated,
              reason: res.result!.reason,
              options: res.result!.plans.map((plan, i) => ({
                draft: res.drafts![i],
                calc: plan.calc,
                lines: plan.lines.map((l) => ({ id: l.id, g: l.g, name: l.name })),
              })),
            })
          if (d.action === 'parse') return ok({ rows: res.rows })
          computed = res.result
          break
        }
        case 'undo':
          if (!session.past.length) return error('没有可撤销的操作')
          s = session.past.pop()!
          break
        case 'new':
          s.q = {}
          s.messages = []
          s.pins = {}
          s.skip = []
          delete s.sale
          break
        case 'demo':
          s = initial()
          break
        case 'lots':
          if (
            !d.lots ||
            new Set(d.lots.map((l) => l.id)).size !== d.lots.length ||
            d.lots.some((l) => checkLot(l).length)
          )
            return error('请核对批次，批号不可重复，整包不可拆')
          s.lots = d.lots
          s.synthetic = false
          break
        case 'sampleStock':
          if (!s.synthetic || !s.lots[0]) return error('只允许切换合成样例')
          s.lots[0].stock = s.lots[0].stock === 3000 ? 2999 : 3000
          break
        case 'config':
          if (!d.c) return error('核价参数不完整')
          s.c = d.c
          if (d.sale === null) delete s.sale
          else if (d.sale) s.sale = d.sale
          break
        case 'resetPins':
          s.pins = {}
          s.skip = []
          break
        case 'lock':
        case 'swap': {
          const lot = s.lots.find((l) => l.id === d.id)
          if (!lot) return error('批次不存在')
          if (d.action === 'swap') {
            if (!d.other || s.pins[d.other] || d.other === lot.id || s.pins[lot.id])
              return error('请先解锁或选择其他批次')
            s.skip.push(d.other)
          }
          s.skip = s.skip.filter((id) => id !== lot.id)
          if (d.g) s.pins[lot.id] = d.g
          else delete s.pins[lot.id]
          break
        }
      }
      if (d.action !== 'undo' && d.action !== 'restore')
        session.past = [...session.past.slice(-14), session.state]
      session.state = s
      session.version++
      session.updated = Date.now()
      return ok(view(session, computed))
    } catch {
      return error('执行失败，输入已保留，请重试或切换离线规则')
    } finally {
      session.busy = false
    }
  }
}
@Module({ controllers: [SeaController] })
export class SeaModule {}
