import { query, extract, merge, solve, yuan, type Query, type Lot, type Plan, type Settings } from './core'
export type Brief = { theme: string; q: Query; single: boolean; ids?: string[]; tone: string }
export type PublicDraft = {
  photoCard?: { edition?: number; spec: string; example: boolean; ai: boolean }
  title: string
  subtitle: string
  items: { name: string; g: number }[]
  amount: number
  delivery: string
  pack: string
  moments: string
  group: string
}
export function brief(text: string, lots: Lot[], ids?: string[], amount?: number, count?: number): Brief {
  const theme =
    text.match(
      /中秋|端午|新春|春节|年货|新年|元旦|周末|团购|国庆|七夕|母亲节|父亲节|教师节|家宴|送礼|促销/,
    )?.[0] || '今日'
  const single = /单品|只卖|只推|单推/.test(text)
  let parsed: Query = {}
  if (/[-负]\s*\d+(?:\.\d+)?\s*(?:元|块|盒)|(?:售价|价格|单价)\s*[-负]/.test(text))
    throw Error('请输入正数售价和盒数')
  try {
    parsed = extract(text.replace(/一(?:套|份)(?=朋友圈|文案|海报|宣传|微信|推广|素材)/g, ''), lots)
  } catch (e) {
    if (!(e instanceof Error && e.message.startsWith('离线未识别'))) throw e
  }
  const q = merge({ qty: 1, budget: 29900, delivery: '含运', min: 1 }, parsed)
  if (!parsed.budget && /售价|价格|单价/.test(text)) {
    const n = text.match(/(?:售价|价格|单价)\s*[¥￥]?\s*(\d+(?:\.\d+)?)/)
    if (n) q.budget = Math.round(+n[1] * 100)
  }
  if (amount) q.budget = amount
  if (count) q.qty = count
  if (ids?.length) {
    const names = lots.filter((l) => ids.includes(l.id)).map((l) => l.name)
    q.need = [...new Set([...(q.need || []), ...names])]
    if (names.length !== ids.length) q.question = '批次已移除，请重新选品'
    if (new Set(names).size !== names.length) q.question = '同一商品只选一个批次'
  }
  if (!q.budget) q.question = '请填写有效售价'
  if (single && q.need?.length !== 1) q.question = '单品推广请选择一种商品'
  return {
    theme,
    q: query.parse(q),
    single,
    ids,
    tone: /活泼|热闹|俏皮/.test(text) ? '活泼' : /简洁|极简|简短/.test(text) ? '简洁' : '温暖',
  }
}
export function campaign(lots: Lot[], c: Settings, b: Brief) {
  const selected = lots
    .filter((l) => !b.ids?.length || b.ids.includes(l.id))
    .filter((l) => !b.single || b.q.need?.includes(l.name))
  return solve(selected, b.q, c, {})
}
export function publish(p: Plan, b: Brief, c: Settings, line?: string): PublicDraft {
  const items = p.lines.map(({ name, g }) => ({ name, g }))
  const title =
    items.length === 1
      ? items[0].name
      : (
          {
            中秋: '中秋团圆礼',
            端午: '端午礼盒',
            春节: '新春礼盒',
            周末: '周末家宴',
            家宴: '家宴好滋味',
            团购: '好物团购',
            年货: '年货礼盒',
          } as Record<string, string>
        )[b.theme] || (['今日', '送礼'].includes(b.theme) ? '组合礼盒' : b.theme + '礼盒')
  const amount = p.calc.total / b.q.qty!
  const names = items.map((i) => i.name + ' ' + i.g + 'g').join('、')
  const delivery = b.q.delivery === '自提' ? '到店自提' : '含运费'
  const subtitle =
    line ||
    (
      {
        中秋: '中秋回家，一起做顿团圆饭。',
        周末: '周末好好吃饭，和家人慢慢聊。',
        团购: '和朋友一起拼一盒，各挑几样爱吃的。',
      } as Record<string, string>
    )[b.theme] ||
    '挑几样家人爱吃的，回家一起下厨。'
  const price =
    '¥' + yuan(amount) + '/盒 · ' + delivery + (b.q.qty! > 1 ? ' · ' + '按' + b.q.qty + '盒核价' : '')
  return {
    items,
    title,
    subtitle,
    amount,
    pack: c.pack,
    delivery: delivery + (b.q.qty! > 1 ? ' · ' + '按' + b.q.qty + '盒核价' : ''),
    moments: [subtitle, '', title + '｜' + c.pack, names, price, '', '想了解搭配或预订，欢迎私信我。'].join(
      '\n',
    ),
    group: [
      '【' + b.theme + '推荐】' + title,
      '每盒有 ' + names,
      price,
      '想要的朋友请留言盒数，我来确认。',
    ].join('\n'),
  }
}
