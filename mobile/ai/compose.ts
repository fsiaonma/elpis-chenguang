export function combine(local: string, remote: string) {
  const conflict = catalog.food.includes(remote) && !!local && !!remote && remote !== local
  return { name: conflict ? '' : remote, conflict }
}
export type Look = { name: string; detail: string; layout: string }
export async function thumbnail(src: string) {
  const img = new Image()
  img.src = src
  await img.decode()
  const c = document.createElement('canvas'),
    edge = Math.min(img.width, img.height)
  c.width = c.height = Math.min(edge, 550)
  c.getContext('2d')!.drawImage(
    img,
    (img.width - edge) / 2,
    (img.height - edge) / 2,
    edge,
    edge,
    0,
    0,
    c.width,
    c.height,
  )
  return c.toDataURL('image/jpeg', 0.86)
}
export async function cloud<T>(
  action: 'look' | 'copy',
  data: Record<string, unknown>,
  signal: AbortSignal,
): Promise<T> {
  if (typeof __CHENGUANG_DEMO__ !== 'undefined' && __CHENGUANG_DEMO__) throw Error('Model disabled in demo')
  const r = await fetch('/api/' + action, {
    method: 'POST',
    credentials: 'omit',
    redirect: 'error',
    signal,
    headers: { 'Content-Type': 'application/json', 'X-Seaflow': '6' },
    body: JSON.stringify({ ...data, agree: true }),
  })
  if (!r.ok) throw Error(String(r.status))
  return r.json()
}

import catalog from './catalog.json'
// Keep the original recognition IDs stable for historical reports.
export const visionNames = [...catalog.food.slice(0, 12), ...catalog.retail, ...catalog.food.slice(12)]
export const cloudNames = visionNames
import menu from './dishes.json'
export function freshen(
  product: string,
  tone: number,
  angle: number,
  output: { lead: string; body: string },
) {
  const book = menu as Record<string, string[][]>
  if (!Object.hasOwnProperty.call(book, product)) return output
  const [lead, detail] = book[product][angle]
  const dish = detail.includes(product) ? detail : product + '可以这样做。' + detail
  const last = output.body.match(/[^。！？]*[。！？]$/)?.[0].trim() || ''
  const touches: Record<string, string[]> = {
    干贝: ['等米粒开了花，先舀一勺尝尝。', '我偏爱那几块炖得透亮的冬瓜。', '撒两粒葱花，端上桌再淋点生抽。'],
    虾皮: [
      '用勺尖划开蒸蛋，舀一勺盖在饭上。',
      '碗里留几片冬瓜，连汤一起舀。',
      '菜一出锅，记得把锅底那几粒也盛出来。',
    ],
    花胶: ['炖好先揭盖，趁热喝第一口。', '给家里人一人盛一碗。', '一盅汤，刚好配一碗白饭。'],
    海带干: ['排骨留到最后，先夹块海带。', '我会再磨一点白胡椒进去。', '这锅汤，我喜欢用大碗装。'],
    紫菜: ['最后再点两滴香油。', '吃完馄饨，汤也要喝到底。', '我喜欢最后再撒一把葱花。'],
    鱿鱼干: ['我喜欢最后再添几片姜。', '饭先盛好，菜出锅就能开吃。', '最后把饭摊平，在锅底多留一小会儿。'],
  }
  const ends = [
    touches[product],
    ['一起坐下来，趁热吃。', '留在家里多吃顿饭，正好。', '把第一碗端给爸妈。'],
    ['想知道一顿用多少，可以问我。', '家里几个人吃？留言帮你估个量。', '想看规格，私信我就好。'],
  ]
  const natural =
    last.length >= 7 && last.length <= 19 && !/评论|留言|私信|价格|规格|欢迎|联系|[！]|[吧呀哦]。/.test(last)
  const close = tone === 0 && natural && last.endsWith('？') ? last : ends[tone][angle]
  const open = tone === 1 ? '回家给爸妈捎点' + product + '，这次换我下厨。' : ''
  return { lead: lead.replace('干贝慢熬一碗粥', '慢火熬一碗粥'), body: open + dish + '\n' + close }
}
