import type { Product, Work } from '../app/pages/library'
export function dayNumber(ms = Date.now()) {
  return Math.floor((ms + 8 * 3600000) / 86400000)
}
export function orderShelf(products: Product[], works: Work[]) {
  const last = new Map<string, number>()
  for (const w of works) if (w.productId && !last.has(w.productId)) last.set(w.productId, Date.parse(w.date))
  return [...products].sort((a, b) => (last.get(a.id) || 0) - (last.get(b.id) || 0))
}
export function nextIdea(history: Work[], day: number, tone: number) {
  const previous = history[0]
  const angle = previous?.capture
    ? ((previous.capture.angle ?? previous.capture.tone) + 1) % 3
    : (day + tone) % 3
  const designs = [
    [1, 4, 5, 3, 2, 0],
    [0, 2, 4, 1, 5, 3],
    [3, 5, 1, 4, 0, 2],
  ][tone]
  const design = designs.find((d) => !history.slice(0, 5).some((w) => w.design === d))!
  return { angle, design }
}
export function productError(p: Omit<Product, 'id'>) {
  if (!p.image) return '请先选择商品照片'
  if (!p.name.trim() || p.name.length > 14 || /[\r\n<>]/.test(p.name)) return '请填写 1 至 14 字商品名'
  if (p.spec.length > 16 || /[\r\n<>]/.test(p.spec)) return '规格最多 16 字'
  if (p.price && (!/^\d{1,6}(\.\d{1,2})?$/.test(p.price) || Number(p.price) <= 0))
    return '售价须大于零，最多保留两位小数'
  return ''
}
export function productFrom(w: Work, id: string): Product | undefined {
  if (!w.capture || w.capture.example || !w.image) return
  return { id, name: w.draft.title, spec: w.capture.spec, price: w.capture.price, image: w.image }
}
export function remember<T extends { id: string }>(list: T[], item: T) {
  return [item, ...list.filter((v) => v.id !== item.id)]
}
export function composeNew(
  product: string,
  tone: number,
  angle: number,
  text: { lead: string; body: string },
  recent: string[],
) {
  const seen = new Set(
    recent
      .filter(Boolean)
      .slice(0, 12)
      .map((t) => t.replace(/\s/g, '')),
  )
  if (!seen.has(text.body.replace(/\s/g, ''))) return text
  const intros = [
    [
      '今天的分享从这款开始，',
      '想换点新意？来看看',
      '给平常的日子添点新意，试试',
      '今天想和大家聊聊',
    ],
    [
      '挑礼物的时候，我会考虑',
      '想给家人一个惊喜，可以看看',
      '给朋友挑礼物时，也可以看看',
      '说起送给朋友的礼物，我想到的是',
    ],
    [
      '这次给大家看的是',
      '今天想推荐的是',
      '想换换口味，可以试试',
      '翻了翻店里的照片，今天想聊聊',
    ],
  ][tone]
  const endings = [
    '想看看细节的朋友，给我留个言。',
    '拿不准怎么选？私信我，说说你的想法。',
    '想了解怎么搭配，欢迎来聊聊。',
    '想知道规格和价格，可以直接问我。',
  ]
  for (let n = 0; n < 16; n++) {
    const body = intros[(n + angle) % 4] + product + '。' + endings[Math.floor(n / 4)]
    if (!seen.has(body.replace(/\s/g, ''))) return { ...text, body }
  }
  return text
}
