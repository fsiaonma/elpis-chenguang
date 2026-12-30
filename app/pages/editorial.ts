import { tr } from './locale'
import type { PublicDraft } from '../modules/sea/marketing'
import type { Shop } from './library.ts'
import { yuan } from '../modules/sea/core.ts'

const botanical = /[Tt]ulips?|花束|鲜花|郁金香|玫瑰|牡丹|合花|向日葵|绣球|绿植|多肉/
const bakery = /[Cc]roissants?|可颂|牛角包|吐司|面包|贝果|曲奇|蛋糕|甜甜圈|饼干|咖啡/
const fashion = /[Hh]andbags?|手袋|包$|衫|裙|外套|围巾|裤|鞋|帽|表$|眼镜|饰|项链|耳环|香水/
const english = new Map(
  Object.entries({
    郁金香: 'Tulips',
    玫瑰花: 'Roses',
    鲜花: 'Flowers',
    向日葵: 'Sunflowers',
    花束: 'Bouquet',
    百合花: 'Lilies',
    可颂: 'Croissant',
    面包: 'Bread',
    蛋糕: 'Cake',
    贝果: 'Bagel',
    吐司: 'Toast',
    曲奇: 'Cookies',
    手袋: 'Handbag',
    背包: 'Backpack',
    托特包: 'Tote',
    围巾: 'Scarf',
    衬衫: 'Shirt',
    香水: 'Perfume',
    耳环: 'Earrings',
    咖啡: 'Coffee',
    红茶: 'Black Tea',
    绿茶: 'Green Tea',
    草莓: 'Strawberries',
    蜂蜜: 'Honey',
  }),
)
type Color = number[]
function mix(a: Color, b: Color, k: number) {
  return a.map((n, i) => Math.round(n * (1 - k) + b[i] * k))
}
const paint = (c: Color, alpha = 1) => 'rgba(' + c.join(',') + ',' + alpha + ')'

// Measure detail and colour on a tiny local proxy. No image or palette leaves this device.
export function samplePhoto(img: HTMLImageElement) {
  const c = document.createElement('canvas')
  const n = (c.width = c.height = 36)
  const g = c.getContext('2d')!
  g.drawImage(img, 0, 0, n, n)
  const px = g.getImageData(0, 0, n, n).data
  const base = [0, 0, 0]
  let weight = 0,
    top = 0,
    bottom = 0
  for (let y = 1; y < n; y++)
    for (let x = 1; x < n; x++) {
      const i = 4 * (y * n + x),
        [r, g, b] = [px[i], px[i + 1], px[i + 2]]
      const sat = Math.max(r, g, b) - Math.min(r, g, b)
      const w = (sat + 14) * (r + g + b > 685 ? 0.18 : 1)
      weight += w
      for (let j = 0; j < 3; j++) {
        base[j] += px[i + j] * w
        const diff = Math.abs(px[i + j] - px[i + j - 4]) + Math.abs(px[i + j] - px[i + j - 4 * n])
        if (y <= 11) top += diff
        if (y >= 25) bottom += diff
      }
    }
  return {
    color: base.map((v) => Math.round(v / weight)),
    top: top / 1188,
    bottom: bottom / 1188,
    ratio: img.width / img.height,
  }
}
export function artDirection(name: string, s: ReturnType<typeof samplePhoto>, shape = '') {
  if (s.ratio > 1.6 || s.ratio < 0.61) return 5
  if (s.ratio > 1.14) return 2
  if (fashion.test(name)) return 1
  if (botanical.test(name)) return s.ratio < 0.92 && s.bottom < 48 ? 3 : 0
  if (bakery.test(name) && s.ratio < 1.05 && s.top < 85) return 4
  if (shape === '长条') return 5
  if (s.ratio > 0.94 || Math.min(s.top, s.bottom) > 35) return 1
  return s.top < s.bottom * 0.72 ? 4 : 3
}

export function editorial(
  ctx: CanvasRenderingContext2D,
  d: PublicDraft,
  style: number,
  shop: Shop,
  img: HTMLImageElement,
  qr: HTMLImageElement | null,
) {
  const { color, ratio } = samplePhoto(img)
  const card = d.photoCard!
  const flower = botanical.test(d.title),
    bread = bakery.test(d.title)
  const tint = flower ? mix(color, [154, 54, 74], 0.43) : bread ? mix(color, [162, 81, 24], 0.44) : color
  const night = mix(tint, [10, 8, 14], 0.79)
  const cream = [255, 252, 244]
  const paper = paint(
    style === 0
      ? mix(tint, cream, 0.85)
      : style === 2
        ? night
        : style === 5
          ? mix(color, cream, 0.81)
          : [251, 249, 244],
  )
  const ink = style === 2 ? '#fff6df' : paint(mix(tint, [12, 11, 15], 0.74))
  const accent = style === 2 ? paint(mix(color, cream, 0.65)) : paint(mix(tint, [31, 19, 20], 0.49))
  const ivory = '#fffaf0'
  const serif = '"Songti SC","STSong","Noto Serif CJK SC","Source Han Serif SC",serif'
  const script = 'Georgia,"Times New Roman",serif'
  const sans = '"PingFang SC","Microsoft YaHei",sans-serif'
  const latin = english.get(d.title)
  const credit = [card.example ? '合成示例' : '', card.ai ? 'AI 辅助创作' : shop.watermark ? '呈光制作' : '']
    .filter(Boolean)
    .map(tr)
    .join('  ·  ')
  const price = d.amount ? '¥' + yuan(d.amount) : ''
  const info = !!(price || card.spec || shop.contact || qr)
  const shopName = shop.name.trim()
  const caption = d.subtitle.trim()
  const floor = info ? 1286 : 1515
  function fill(x: number, y: number, w: number, h: number, col: string) {
    ctx.fillStyle = col
    ctx.fillRect(x, y, w, h)
  }
  function rule(x: number, y: number, w: number, col: string) {
    ctx.save()
    ctx.globalAlpha = 0.45
    fill(x, y, w, 2, col)
    ctx.restore()
  }
  function type(
    t: string,
    x: number,
    y: number,
    size: number,
    max: number,
    col: string,
    align: CanvasTextAlign = 'center',
    font = serif,
    weight = '500',
  ) {
    if (!t) return
    ctx.fillStyle = col
    ctx.textBaseline = 'middle'
    ctx.textAlign = align
    ctx.font = weight + ' ' + size + 'px ' + font
    const fitted = Math.min(size, (size * max) / Math.max(ctx.measureText(t).width, 1))
    ctx.font = weight + ' ' + fitted + 'px ' + font
    ctx.fillText(t, x, y, max)
  }
  function photo(x: number, y: number, w: number, h: number, contain = false) {
    const scale = (contain ? Math.min : Math.max)(w / img.width, h / img.height)
    const a = scale * img.width,
      b = scale * img.height
    ctx.save()
    ctx.beginPath()
    ctx.rect(x, y, w, h)
    ctx.clip()
    ctx.drawImage(img, x + (w - a) / 2, y + (h - b) / 2, a, b)
    ctx.restore()
  }
  function shade(from: number, to: number, dark: number) {
    const grad = ctx.createLinearGradient(0, from, 0, to)
    for (const [k, v] of [
      [0, dark],
      [0.42, dark * 0.87],
      [0.74, dark * 0.43],
      [1, 0],
    ])
      grad.addColorStop(k, paint(night, v))
    ctx.fillStyle = grad
    ctx.fillRect(0, Math.min(from, to), 1200, Math.abs(from - to))
  }
  // A small hand-drawn botanical, wheat or faceted diamond ornament.
  function motif(x: number, y: number, col: string, scale = 1) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(scale, scale)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = 3
    ctx.strokeStyle = col
    const path = flower
      ? 'M-6 43 Q6 20 0 -2 M0 -2 Q-26 -4 -22 -37 Q2 -28 4 -6 M2 -2 Q26 -8 24 -41 Q6 -31 2 -12 M-12 -32 L-4 -45 Q3 -41 10 -29 M-3 36 Q-27 28 -30 6 Q-8 12 -3 36 M1 24 Q10 6 31 1 Q27 15 1 24'
      : bread
        ? 'M-28 44 Q0 10 18 -28 M-12 22 Q-27 9 -19 -10 Q-7 -1 -12 22 M-10 19 Q5 7 22 12 Q8 26 -10 19 M1 0 Q-10 -8 -4 -29 Q7 -20 1 0 M3 -4 Q14 -17 32 -13 Q20 0 3 -4 M13 -17 Q13 -36 28 -46 Q28 -25 13 -17'
        : 'M-36 0 Q-7 -3 0 -38 Q7 -3 36 0 Q7 3 0 38 Q-7 3 -36 0 Z M-12 0 L0 -13 L12 0 L0 13 Z'
    ctx.stroke(new Path2D(path))
    ctx.restore()
  }
  function captionLine(y: number, col: string, x = 600, w = 1040, align: CanvasTextAlign = 'center') {
    const chars = Array.from(caption)
    if (chars.length <= 22) {
      type(caption, x, y, 57, w, col, align)
      return
    }
    const k = Math.ceil(chars.length / 2)
    type(chars.slice(0, k).join(''), x, y - 25, 44, w, col, align)
    type(chars.slice(k).join(''), x, y + 27, 44, w, col, align)
  }
  fill(0, 0, 1200, 1600, paper)
  const full = style === 3 || style === 4
  const fg = full ? ivory : ink
  if (full) {
    if (style === 4 && bread && latin) {
      fill(0, 0, 1200, 1600, paint(night))
      const y = info ? 186 : 266
      photo(0, y, 1200, 1600 - y)
      shade(y, y + 375, 1)
    } else photo(0, 0, 1200, 1600)
    if (style === 3) {
      shade(1600, floor - 596, 0.97)
      if (shopName) {
        shade(0, 310, 0.72)
        type(shopName, 76, 90, 45, 1048, ivory, 'left', sans)
      }
      const y = floor - (caption ? 236 : 152)
      if (latin) type(latin, 600, y - 155, 106, 900, ivory, 'center', script, 'italic')
      else motif(600, y - 152, ivory, 0.88)
      type(d.title, 600, y, 184, 1060, ivory, 'center', serif, '600')
      captionLine(floor - 61, ivory)
    } else {
      shade(0, 732, 0.95)
      if (!latin || !caption) shade(1600, info ? 1040 : 1390, info ? 0.94 : 0.58)
      const crest = !!(bread && latin && !shopName)
      if (crest) {
        motif(600, 79, ivory, 0.97)
        rule(430, 79, 91, ivory)
        rule(679, 79, 91, ivory)
      }
      const offset = shopName || crest ? 72 : 0
      if (shopName) type(shopName, 600, 66, 40, 1030, ivory, 'center', sans)
      if (latin) {
        type(latin, 600, 157 + offset, 220, 1046, ivory, 'center', script, 'italic')
        type(d.title, 600, 330 + offset, 80, 1050, ivory)
      } else {
        motif(600, 77 + offset, ivory, 0.76)
        type(d.title, 600, 232 + offset, 165, 1050, ivory, 'center', serif, '600')
      }
      if (latin && caption) shade(1600, info ? 867 : 1180, 0.92)
      captionLine(latin ? floor - 70 : 397 + offset, ivory)
    }
  } else if (style === 0) {
    const top = shopName ? 149 : 78,
      edge = floor - 344
    if (shopName) type(shopName, 600, 81, 44, 984, accent)
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(111, edge)
    ctx.lineTo(111, top + 411)
    ctx.bezierCurveTo(111, top - 137, 1089, top - 137, 1089, top + 411)
    ctx.lineTo(1089, edge)
    ctx.closePath()
    ctx.clip()
    photo(111, top, 978, edge - top)
    ctx.restore()
    rule(111, edge + 56, 403, accent)
    rule(686, edge + 56, 403, accent)
    motif(600, edge + 52, accent, 0.79)
    type(d.title, 600, edge + 173, 140, 1040, ink, 'center', serif, '600')
    captionLine(floor - 39, accent)
  } else if (style === 1) {
    const top = shopName ? 148 : 62
    if (shopName) {
      type(shopName, 64, 78, 46, 917, ink, 'left')
      motif(1089, 75, accent, 0.68)
    }
    const h = floor - top - 314
    photo(62, top, 1076, h, Math.abs(Math.log(1076 / h / ratio)) > 0.12)
    const y = floor - 178
    const side = latin && d.title.length <= 4
    type(d.title, 66, y, 152, side ? 641 : 1050, ink, 'left', serif, '600')
    if (side) type(latin!, 1121, y, 93, 403, accent, 'right', script, 'italic')
    captionLine(floor - 35, accent, 72, 1055, 'left')
  } else if (style === 2) {
    const h = floor - (shopName ? 421 : 340)
    photo(0, 0, 1200, h)
    if (shopName) type(shopName, 600, h + 66, 44, 992, accent)
    const y = floor - 196
    const marks = d.title.length <= 4
    if (marks) {
      rule(76, y, 116, accent)
      rule(1008, y, 116, accent)
    }
    type(d.title, 600, y, 166, marks ? 762 : 1050, ink, 'center', serif, '600')
    captionLine(floor - 52, accent)
  } else {
    const top = shopName ? 148 : 65
    if (shopName) type(shopName, 600, 77, 45, 1020, ink)
    const h = floor - top - 317
    photo(61, top, 1078, h, true)
    type(d.title, 600, floor - 192, 146, 1045, ink, 'center', serif, '600')
    captionLine(floor - 49, accent)
  }
  if (info) {
    const w = qr ? 790 : 1048
    rule(76, 1326, w, fg)
    const hasLine = !!(price || card.spec)
    const y = shop.contact && hasLine ? 1400 : 1430
    if (price) type(price, 76, y, 76, card.spec ? 362 : w, fg, 'left', script, '500')
    if (card.spec)
      type(card.spec, price ? 76 + w : 76, y, 48, price ? w - 393 : w, fg, price ? 'right' : 'left', sans)
    if (shop.contact) type(shop.contact, 76, hasLine ? 1494 : y, 41, w, fg, 'left', sans, '400')
    if (qr) {
      fill(914, 1325, 210, 210, '#fff')
      const s = 184 / Math.max(qr.width, qr.height)
      ctx.drawImage(qr, 1019 - (qr.width * s) / 2, 1430 - (qr.height * s) / 2, qr.width * s, qr.height * s)
    }
  }
  type(credit, 1124, 1562, 26, 980, fg, 'right', sans, '400')
}
