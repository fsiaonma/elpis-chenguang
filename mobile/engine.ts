// Only local data. No HTTP transport, model key, or shared storage.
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
  parseLine,
  solve,
} from '../app/modules/sea/core'
import type { State } from '../app/modules/sea/agent'
import { brief, campaign, publish } from '../app/modules/sea/marketing'
import { z } from 'zod'
const compute = (s: State) =>
  solve(
    s.lots.filter((l) => !s.skip.includes(l.id)),
    s.q,
    s.c,
    s.pins,
    s.sale,
  )
type Session = { version: number; state: State; past: State[] }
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
    configured: false,
    provider: 'off',
    undo: session.past.length > 0,
    reason: result.reason,
    plans: result.plans.map((p) => ({ ...p, preview: customer(p, s.q, s.c) })),
  }
}
const ok = (data: unknown) => ({ success: true, data })
const error = (error: string) => ok({ error })

export function createWorkspace() {
  const session: Session = { version: 0, state: initial(), past: [] }
  return async ({ data }: { data: Record<string, unknown> }): Promise<{ success: boolean; data: any }> => {
    if (!data.action) return ok({ ...view(session), key: 'device' })
    const parsed = command.safeParse(data)
    if (!parsed.success) return error('字段或数值有误，请检查金额、单位和数量')
    const d = parsed.data
    if (d.action === 'read') return ok(view(session))
    if (d.version !== session.version) return error('工作区已更新，请刷新后重试')

    try {
      let s = structuredClone(session.state)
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

        case 'campaign': {
          if (!d.text) return error('请先描述想推广的商品')
          const spec = brief(d.text, s.lots, d.ids, d.sale ?? undefined, d.count)
          const result = campaign(s.lots, s.c, spec)
          return ok({
            brief: spec,
            generated: false,
            reason: result.reason,
            options: result.plans.map((plan) => ({
              draft: publish(plan, spec, s.c),
              calc: plan.calc,
              lines: plan.lines.map(({ id, name, g }) => ({ id, name, g })),
            })),
          })
        }
        case 'parse': {
          const rows = d.text?.trim().split(/\n+/) ?? []
          if (!rows.length || rows.length > 16) return error('请录入 1 至 16 个批次')
          return ok({ rows: rows.map(parseLine) })
        }
        case 'ask': {
          if (!d.text) return error('请填写客户原话')
          const old = s.q.budget,
            prior = compute(s).plans[0]
          s.q = merge(s.q, extract(d.text, s.lots))
          if (old !== s.q.budget) delete s.sale
          s.messages = [...s.messages, d.text].slice(-12)
          const after = compute(s).plans[0]
          if (prior && after) {
            const diff = after.lines
              .filter((line) => !prior.lines.some((l) => l.id === line.id && l.g === line.g))
              .map((l) => l.name + ' ' + l.g + ' 克')
            for (const l of prior.lines)
              if (!after.lines.some((x) => x.name === l.name)) diff.push('移除' + l.name)
            if (diff.length) s.change = diff.join('，')
          }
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

      return ok(view(session))
    } catch (e) {
      return error(
        e instanceof z.ZodError
          ? '请检查数量、单位和价格范围'
          : e instanceof Error
            ? e.message
            : '请检查后重试',
      )
    }
  }
}
export default createWorkspace()
