import { z } from 'zod'
const label = z.string().trim().max(32)
const product = label.min(1).regex(/^[\p{L}\d·（）()-]+$/u)
const grams = z.number().int().positive().max(100000)
export const lotSchema = z
  .object({
    id: z.string().regex(/^[a-zA-Z0-9-]{1,24}$/),
    name: product,
    alias: label,
    grade: label,
    origin: label,
    life: label,
    cert: label,
    soak: label,
    fixed: z.boolean(),
    step: grams,
    base: grams,
    cost: z.number().int().min(1).max(10000000),
    stock: z.number().int().min(0).max(100000000),
    unit: z.enum(['市斤', '公斤', '包', '克']),
  })
  .strict()
export type Lot = z.infer<typeof lotSchema>
export const settings = z
  .object({
    channel: label.min(1),
    pack: product,
    fee: z.number().min(0).max(100).multipleOf(0.01),
    shipping: z.number().int().min(0).max(10000000),
    box: z.number().int().min(0).max(1000000),
    moq: z.number().int().min(1).max(5000),
    target: z.number().int().min(0).max(100),
  })
  .strict()
export type Settings = z.infer<typeof settings>
export const defaults: Settings = {
  channel: '微信直销',
  pack: '手提礼盒',
  fee: 0,
  shipping: 1800,
  box: 1200,
  moq: 1,
  target: 25,
}
const names = z.array(product).max(24)
export const query = z
  .object({
    qty: z.number().int().positive().max(5000),
    budget: z.number().int().positive().max(10000000),
    min: z.number().int().positive().max(24),
    target: z.number().int().min(0).max(100),
    need: names,
    ban: names,
    prefer: names,
    weights: z.record(product, grams),
    grades: z.record(product, product),
    use: label,
    delivery: z.enum(['含运', '自提']),
    clear: names,
    question: z.string().max(100),
  })
  .partial()
  .strict()
export type Query = z.infer<typeof query>
export type Line = Lot & { g: number }
export type Pins = Record<string, number>
export const example =
  '给老客户配 20 盒，单盒含运费不超 299 元，每盒至少 3 样，要有干贝，不要虾皮。商家要求贡献利润率至少 25%。'
const blank = { grade: '', origin: '', life: '', cert: '', soak: '', alias: '' }
function productLot(
  name: string,
  id: string,
  alias: string,
  stock: number,
  cost: number,
  step: number,
  fixed: boolean,
  grade: string,
): Lot {
  return {
    ...blank,
    name,
    id,
    alias,
    stock,
    cost,
    grade,
    fixed,
    step,
    unit: fixed ? '包' : '市斤',
    base: fixed ? step : 500,
  }
}
export const seed = [
  productLot('干贝', 'GB-01', '瑶柱', 3000, 12000, 50, false, '特级'),
  productLot('鱿鱼干', 'YY-02', '干鱿鱼', 6000, 19800, 50, false, '大号'),
  productLot('海带干', 'HD-03', '干海带', 8000, 2200, 100, true, '厚片'),
  productLot('花胶', 'HJ-04', '鱼胶', 2500, 35600, 25, false, '小号'),
  productLot('虾皮', 'XP-05', '虾米皮', 5500, 2500, 50, false, '淡干'),
  productLot('紫菜', 'ZC-06', '头水紫菜', 4000, 1600, 50, true, '头水'),
]
const unitG = (s: string) => (/公斤|千克|kg/i.test(s) ? 1000 : /斤/.test(s) ? 500 : 1)
export function parseLine(raw: string) {
  const t = raw.trim().replace(/\s+/g, ' ')
  const field = (k: string) => t.match(new RegExp(k + '[：:]? *([^ ,，；;]+)'))?.[1] || ''
  const id =
    t.match(/(?:^|[ ，,]|批号[:：]?|批次[:：]?)([A-Za-z]+-?\d[\w-]*)(?=$|[ ，,])/i)?.[1] ||
    field('批号') ||
    field('批次')
  const name = t.match(/^(?:品名[:：]?)?\s*([\p{L}]+?)(?=[ (（，,]|$)/u)?.[1] || ''
  const fixed = /固定|整包|预包装/.test(t)
  const price = t.match(/([\d.]+)\s*元\s*[／/]\s*(公斤|千克|kg|市斤|斤|克|包)/i)
  const weight = t
    .replace(/(?:可售|库存|余量)\s*[:：]?\s*[\d.]+\s*(公斤|千克|kg|市斤|斤|克|g|包)/gi, '')
    .match(/([\d.]+)\s*(公斤|千克|kg|市斤|斤|克|g)/i)
  const step = weight ? Number(weight[1]) * unitG(weight[2]) : 0
  const stock = t.match(/(?:可售|库存|余量)\s*[:：]?\s*([\d.]+)\s*(公斤|千克|kg|市斤|斤|克|g|包)/i)
  const u = price?.[2] || ''
  const unit = (
    u === '包' ? '包' : unitG(u) === 500 ? '市斤' : unitG(u) === 1000 ? '公斤' : '克'
  ) as Lot['unit']
  return {
    name,
    id,
    alias: field('别名') || t.match(/[（(]([^）)]+)/)?.[1] || '',
    grade: field('等级'),
    origin: field('产地'),
    life: field('保质期'),
    cert: field('认证'),
    soak: field('泡发率'),
    fixed,
    step: fixed || /散装|分装/.test(t) ? step : 0,
    unit,
    base: unit === '包' ? step : unitG(u),
    cost: price ? Math.round(+price[1] * 100) : 0,
    stock: stock ? Number(stock[1]) * (stock[2] === '包' ? step : unitG(stock[2])) : -1,
  }
}
export function checkLot(l: Lot) {
  const errors: string[] = []
  if (!l.name || !l.id) errors.push('缺品名或批号')
  if (!l.step) errors.push('请确认散装步长或整包净重')
  if (
    !l.cost ||
    !l.base ||
    l.base !== (l.unit === '包' ? l.step : unitG(l.unit)) ||
    (!l.fixed && l.unit === '包')
  )
    errors.push('请明确进价单位，散装不能按包计价')
  if (l.stock < 0 || (l.fixed && l.stock % l.step !== 0)) errors.push('请核对可售量与整包数')
  if (!errors.length && !lotSchema.safeParse(l).success) errors.push('核对批号、品名和数值范围')
  return errors
}
function cn(t: string) {
  return t
    .replace(/千克/g, '公斤')
    .replace(/[零一二两三四五六七八九十百千]+(?=\s*(?:份|盒|套|箱|元|块|款|种|样|克|斤|包))/g, (s) => {
      let n = 0,
        x = 0
      for (const c of s) {
        const p = ({ 十: 10, 百: 100, 千: 1000 } as Record<string, number>)[c]
        if (p) {
          n += (x || 1) * p
          x = 0
        } else x = '零一二三四五六七八九'.indexOf(c === '两' ? '二' : c)
      }
      return String(n + x)
    })
}
export function extract(raw: string, lots: Lot[]): Query {
  let s = cn(raw).replace(/\s+/g, '')
  for (const l of lots) if (l.alias) s = s.replaceAll(l.alias, l.name)
  const out: Query = {}
  const qty = s.match(/(\d+)(?:份|盒|套|箱)/),
    money =
      s.match(/(\d+(?:\.\d+)?)个?(?:元|块)/) || s.match(/(?:预算|不超(?:过)?|压到|控制在)(\d+(?:\.\d+)?)/)
  const min = s.match(/(\d+)(?:样|款|种)/),
    target = s.match(/(?:利润率|贡献率|毛利)[^，。\d]{0,6}(\d+)%/)
  if (qty) out.qty = +qty[1]
  if (money) out.budget = Math.round(+money[1] * 100)
  if (/总预算|总共\d+(元|块)|整单预算/.test(s) && money) {
    if (qty) out.budget = Math.floor(out.budget! / +qty[1])
    else throw Error('请同时注明总预算和盒数')
  }
  if (min) out.min = +min[1]
  if (target) out.target = +target[1]
  if (/自提|自己.*拿|到店取/.test(s)) out.delivery = '自提'
  else if (/含运|包邮|寄|快递|送货/.test(s)) out.delivery = '含运'
  const use = s.match(/老客户|走亲戚|送礼|自用|自己吃|年货|团购|伴手礼|员工福利/)
  if (use) out.use = use[0]
  const products = new Set([...lots.map((l) => l.name), ...seed.map((l) => l.name)])
  for (const n of products) {
    const i = s.lastIndexOf(n)
    if (i < 0) continue
    const before = s
        .slice(0, i)
        .split(/[，,。！；]/)
        .pop()!,
      after = s.slice(i + n.length).split(/[，,。！；]/)[0]
    const grade = [...lots.map((l) => l.grade), '特级', '一级', '二级', '大号', '小号'].find(
      (g) => g && before.endsWith(g),
    )
    if (grade) (out.grades ??= {})[n] = grade
    const prior = s.slice(0, i)
    if (
      prior.includes(n) &&
      /(?:不要|别放|不放|禁选|去掉)$/.test(before) &&
      ['要有', '必须有', '必选'].some((k) => prior.includes(k + n))
    )
      out.question = n + ' 同时为必选和禁选，请明确是否保留。'
    if (/^(?:每盒)?(?:加|减)\d/.test(after)) out.question = '请明确' + n + '调整后每盒共多少克。'
    const w = after.match(
      /^(?:每盒|每份|都|要|加到|改到|调到|改为|改成|至少|放|装|为|加至|换成|净重)*(\d+(?:\.\d+)?)(公斤|千克|市斤|斤|克|g)/i,
    )
    if (/取消禁选|不限|可以放/.test(before) || /^(也行|也可以|不限)/.test(after)) {
      ;(out.clear ??= []).push(n)
      continue
    }
    if (
      (!w && /^(?:不要了|去掉|换成|改成|换掉|不放|就算了)/.test(after)) ||
      /(?:不要|别来|别放|别加|不放|不含|去掉|禁选|不要放|剔除|去除|不想要|换掉|不要再放)(?:.*[、和])?$/.test(
        before,
      )
    ) {
      ;(out.ban ??= []).push(n)
      continue
    }
    if (w) {
      ;(out.weights ??= {})[n] = Number(w[1]) * unitG(w[2])
    }
    if (!w && /(?:最好|尽量|偏好|优先|喜欢|想要)(?:能有|有|加|放|带)?$/.test(before))
      (out.prefer ??= []).push(n)
    else (out.need ??= []).push(n)
  }
  const unknown = s
    .split(/[，。；,！]/)
    .find(
      (clause) =>
        /^(必须有|必选|要有|不要|别放|别来|不放|一定要)/.test(clause) &&
        ![...products].some((n) => clause.includes(n)),
    )
  if (unknown) out.question = '未匹配「' + unknown.slice(0, 24) + '」，请核对货签品名并重新说明。'
  if (!Object.keys(out).length)
    throw Error('离线未识别。请写明盒数、每盒预算，或用“把干贝换成鱿鱼干”等句式。')
  return query.parse(out)
}
export function merge(prev: Query, patch: Query): Query {
  const changed = new Set([
    ...(patch.clear || []),
    ...(patch.need || []),
    ...(patch.ban || []),
    ...Object.keys(patch.weights || {}),
  ])
  const keep = (a: string[] = []) => a.filter((n) => !changed.has(n))
  const weights = { ...prev.weights, ...patch.weights }
  const grades = { ...prev.grades, ...patch.grades }
  for (const n of [...(patch.ban || []), ...(patch.clear || [])]) delete grades[n]
  for (const n of [...(patch.ban || []), ...(patch.clear || [])]) delete weights[n]
  const q: Query = {
    ...prev,
    ...patch,
    weights,
    grades,
    need: [...new Set([...keep(prev.need), ...(patch.need || []), ...Object.keys(weights)])],
    ban: [...new Set([...keep(prev.ban), ...(patch.ban || [])])],
    prefer: [...new Set([...keep(prev.prefer), ...(patch.prefer || [])])],
  }
  delete q.clear
  if (!patch.question) delete q.question
  if (patch.need?.some((n) => patch.ban?.includes(n)))
    q.question = '同一商品同时为必选和禁选，请明确是否保留。'
  return query.parse(q)
}
export function price(lines: Line[], qty: number, budget: number, c: Settings) {
  const goods = lines.reduce((sum, l) => sum + Math.round((l.cost * l.g * qty) / l.base), 0)
  const total = qty * budget,
    fee = Math.round((total * Math.round(c.fee * 100)) / 10000),
    box = c.box * qty,
    shipping = c.shipping
  const profit = total - goods - fee - box - shipping
  return { goods, total, fee, box, shipping, profit, margin: (profit * 100) / total }
}
export type Plan = { lines: Line[]; calc: ReturnType<typeof price> }
export function solve(lots: Lot[], q: Query, c: Settings, pins: Pins, sale?: number) {
  const plans: Plan[] = [],
    fail = (reason: string) => ({ plans, reason })
  const { qty, budget } = q,
    min = q.min || 1,
    target = Math.max(q.target ?? 0, c.target),
    unit = sale ?? budget
  if (q.question) return fail(q.question)
  if (!qty || !budget || !unit) return fail(!qty ? '要配多少盒？' : '每盒预算是多少元？')
  if (qty < c.moq) return fail('未达到起订量 ' + c.moq + ' 盒，可调整渠道或盒数')
  if (unit > budget) return fail('报价超出预算，请下调单盒售价')
  if (q.delivery === '自提') c = { ...c, shipping: 0 }
  const need = new Set(q.need),
    used = new Set<string>(),
    fixed: Line[] = []
  for (const [id, g] of Object.entries(pins)) {
    const l = lots.find((l) => l.id === id)
    if (!l || used.has(l.name)) return fail('锁定批次重复或已移除，请解锁')
    if (
      q.ban?.includes(l.name) ||
      (q.grades?.[l.name] && q.grades[l.name] !== l.grade) ||
      (q.weights?.[l.name] && q.weights[l.name] !== g)
    )
      return fail(l.name + ' 锁定项与新要求冲突，请先解锁或修改要求')
    if (g % l.step || g * qty > l.stock)
      return fail(l.name + ' ' + id + ' 无法按锁定克数供货，请解锁换批或修改数量')
    used.add(l.name)
    fixed.push({ ...l, g })
    need.delete(l.name)
  }
  for (const [name, grade] of Object.entries(q.grades || {})) {
    if (need.has(name) && !lots.some((l) => l.name === name && l.grade === grade))
      return fail(name + ' 没有符合「' + grade + '」的批次，请核对等级或更换要求')
  }
  const available = lots
    .filter(
      (l) =>
        !used.has(l.name) &&
        !q.ban?.includes(l.name) &&
        (!q.grades?.[l.name] || l.grade === q.grades[l.name]),
    )
    .map((l) => ({ ...l, g: q.weights?.[l.name] ?? l.step }))
  const pool = available.filter((l) => l.g % l.step === 0 && l.g * qty <= l.stock)
  for (const n of need)
    if (!pool.some((l) => l.name === n)) {
      const options = available.filter((l) => l.name === n)
      if (!options.length) return fail(n + ' 为必选但被禁选或无批次，请调整要求或录入新批次')
      return fail(
        options
          .map((l) =>
            l.g % l.step
              ? n + ' ' + l.id + ' 需按 ' + l.step + ' 克整份分装'
              : n +
                ' ' +
                l.id +
                ' 需 ' +
                l.g * qty +
                ' 克，可售 ' +
                l.stock +
                ' 克，缺 ' +
                (l.g * qty - l.stock) +
                ' 克，最多 ' +
                Math.floor(l.stock / l.g) +
                ' 盒',
          )
          .join('；') + '。可调低克数或换批。',
      )
    }
  const groups = [...new Set(pool.map((l) => l.name))]
  if (groups.length + fixed.length < min)
    return fail('库存与禁选条件下最多 ' + (groups.length + fixed.length) + ' 样，请调整盒数、样数或补充批次')
  const candidates: Plan[] = []
  // Each SKU has its own group. Limit optional varieties in the gift assortment.
  function walk(i: number, lines: Line[]) {
    if (lines.length > Math.max(4, min, fixed.length + need.size + (q.prefer?.length || 0))) return
    if (i === groups.length) {
      if (lines.length < min) return
      const calc = price(lines, qty!, unit!, c)
      if (calc.profit * 100 >= calc.total * target) candidates.push({ lines, calc })
      return
    }
    const n = groups[i]
    for (const l of pool.filter((l) => l.name === n)) walk(i + 1, [...lines, l])
    if (!need.has(n)) walk(i + 1, lines)
  }
  walk(0, fixed)
  if (!candidates.length) return fail('所有可售组合都低于 ' + target + '% 贡献利润率，请调整预算、费用或选品')
  const pref = (p: Plan) => p.lines.filter((l) => q.prefer?.includes(l.name)).length
  const top = structuredClone(
    candidates.sort(
      (a, b) => pref(b) - pref(a) || b.lines.length - a.lines.length || b.calc.goods - a.calc.goods,
    )[0],
  )
  const spare = candidates
    .filter(
      (p) =>
        p.lines.some((l) => !top.lines.some((x) => x.id === l.id)) || p.lines.length !== top.lines.length,
    )
    .sort((a, b) => pref(b) - pref(a) || a.calc.goods - b.calc.goods)[0]
  // Allocate remaining budget in whole portions to the fuller option, capped at a practical sample serving.
  for (const l of top.lines) {
    if (l.fixed || pins[l.id] || q.weights?.[l.name]) continue
    const cap = Math.max(l.step, l.name === '花胶' ? 75 : l.name === '干贝' ? 100 : 150)
    while (l.g + l.step <= cap && (l.g + l.step) * qty <= l.stock) {
      l.g += l.step
      const calc = price(top.lines, qty, unit, c)
      if (calc.profit * 100 < calc.total * target) {
        l.g -= l.step
        break
      }
      top.calc = calc
    }
  }
  plans.push(top)
  if (spare) plans.push(spare)
  else if (top.lines.some((l) => !l.fixed && !pins[l.id] && !q.weights?.[l.name] && l.g > l.step)) {
    const lines = top.lines.map((l) => ({ ...l, g: pins[l.id] || q.weights?.[l.name] || l.step }))
    plans.push({ lines, calc: price(lines, qty, unit, c) })
  }
  return { plans, reason: '' }
}
export const yuan = (c: number) => (c / 100).toFixed(2).replace(/\.00$/, '')
export function customer(p: Plan, q: Query, c: Settings) {
  return [
    '组合礼盒 × ' + q.qty + ' 盒',
    '每盒内含 ' + p.lines.map((l) => l.name + ' ' + l.g + '克').join('、'),
    c.pack + ' · ' + (q.delivery === '自提' ? '到店自提' : '含运费'),
    '每盒 ¥' + yuan(p.calc.total / q.qty!) + '，合计 ¥' + yuan(p.calc.total),
  ].join('\n')
}
