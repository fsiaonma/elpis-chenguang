import { asset } from './runtime'
import { editorial } from './editorial.ts'
import { mobile } from './platform.ts'
import type { PublicDraft } from '../modules/sea/marketing'
import type { Shop } from './library.ts'
import { yuan, seed } from '../modules/sea/core.ts'
export const templates = ['月满人家', '海风小集', '山海珍礼', '周末鲜报', '一席家宴', '渔港手记']
export const catalog = asset('/studio/catalog.png'),
  gift = asset('/studio/gift.png'),
  coast = asset('/studio/coast.png')
export const source = (n: string) => {
  const i = seed.findIndex((l) => l.name === n)
  return i < 0 ? '' : catalog + '#' + i
}
const cached = new Map<string, Promise<HTMLImageElement>>()
export function load(src: string) {
  const url = src.split('#')[0]
  const loadImage = async () => {
    const img = new Image()
    img.src = url
    await img.decode()
    return img
  }
  if (!url.startsWith(asset('/studio/'))) return loadImage()
  if (!cached.has(url))
    cached.set(
      url,
      loadImage().catch((e) => {
        cached.delete(url)
        throw e
      }),
    )
  return cached.get(url)!
}
export async function render(
  canvas: HTMLCanvasElement,
  d: PublicDraft,
  style: number,
  shop: Shop,
  images: string[],
  width = 1200,
) {
  const used = images.filter(Boolean).slice(0, 4)
  const art = await Promise.all(used.map(load)),
    qr = shop.qr ? await load(shop.qr) : null
  const temp = canvas
  temp.width = width
  temp.height = (width * 4) / 3
  const ctx = temp.getContext('2d')!
  ctx.scale(width / 1200, width / 1200)
  const serif = '"Songti SC","STSong","Noto Serif CJK SC",serif',
    sans = '"PingFang SC","Microsoft YaHei",sans-serif'
  function text(
    v: string,
    x: number,
    y: number,
    s: number,
    c: string,
    max = 1050,
    align: CanvasTextAlign = 'center',
    ser = false,
    weight = 600,
  ) {
    ctx.textAlign = align
    ctx.fillStyle = c
    ctx.textBaseline = 'middle'
    ctx.font = weight + ' ' + s + 'px ' + (ser ? serif : sans)
    const len = ctx.measureText(v).width
    if (len > max) ctx.font = weight + ' ' + Math.max(16, (s * max) / len) + 'px ' + (ser ? serif : sans)
    ctx.fillText(v, x, y, max)
  }
  function rect(x: number, y: number, w: number, h: number, c: string, r = 0) {
    ctx.fillStyle = c
    ctx.beginPath()
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r)
    else ctx.rect(x, y, w, h)
    ctx.fill()
  }
  function dot(x: number, y: number, r: number, c: string) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = c
    ctx.fill()
  }
  function ring(x: number, y: number, r: number, c: string, line = 2) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.strokeStyle = c
    ctx.lineWidth = line
    ctx.stroke()
  }
  function photo(x: number, y: number, w: number, h: number, r = 0) {
    ctx.save()
    ctx.beginPath()
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r)
    else ctx.rect(x, y, w, h)
    ctx.clip()
    rect(x, y, w, h, '#e6dcc0')
    if (!art.length) {
      text(d.title, x + w / 2, y + h / 2, 124, '#625136', w - 50, 'center', true)
      ctx.restore()
      return
    }
    const count = art.length
    art.forEach((img, k) => {
      const a = count === 1 ? w : count === 3 && k === 0 ? w * 0.57 : w / 2
      const b = count < 3 || (count === 3 && k === 0) ? h : h / 2
      const xx = x + (count === 3 && k !== 0 ? w * 0.57 : (k % 2) * a),
        yy = y + (count >= 3 && k >= 2 ? h / 2 : 0)
      const col = used[k].split('#')[1]
      const iw = col !== undefined ? img.width / 2 - 6 : img.width,
        ih = col !== undefined ? img.height / 3 - 6 : img.height
      const left = col !== undefined ? ((Number(col) % 2) * img.width) / 2 + 3 : 0,
        top = col !== undefined ? (Math.floor(Number(col) / 2) * img.height) / 3 + 3 : 0
      const scale = Math.max(a / iw, b / ih)
      ctx.drawImage(
        img,
        left + (iw - a / scale) / 2,
        top + (ih - b / scale) / 2,
        a / scale,
        b / scale,
        xx,
        yy,
        a,
        b,
      )
    })
    ctx.restore()
  }
  function waves(y: number, color: string, amp = 45) {
    for (let j = 0; j < 14; j++) {
      ctx.beginPath()
      for (let i = -10; i < 1211; i += 5)
        ctx.lineTo(
          i,
          y + j * 13 + Math.sin(i * 0.01 + j * 0.07) * amp + Math.cos(i * 0.005 - j * 0.12) * amp * 0.7,
        )
      ctx.strokeStyle = color
      ctx.lineWidth = 2
      ctx.stroke()
    }
  }
  function star(x: number, y: number, r: number, color: string) {
    ctx.save()
    ctx.translate(x, y)
    for (let j = 0; j < 10; j++) {
      ctx.rotate(Math.PI / 10)
      rect(-r, -2, r * 2, 4, color)
    }
    ctx.restore()
  }
  if (d.photoCard?.edition === 9 && art[0]) return editorial(ctx, d, style, shop, art[0], qr)
  // The same drawing routine powers the cover gallery, shop previews and exports.
  // Keep edition 7 untouched so reopening a saved poster never restyles it.
  if (d.photoCard?.edition === 8 && style === 3 && art[0]) {
    const card = d.photoCard
    const label = new Map([
      ['郁金香', 'Tulips'],
      ['可颂', 'Croissant'],
      ['手袋', 'Handbag'],
    ]).get(d.title)
    const color = d.title === '手袋' ? '16,31,43' : d.title === '可颂' ? '52,23,4' : '45,20,29'
    const cream = '#fffaf0'
    photo(0, 0, 1200, 1600)
    const shade = ctx.createLinearGradient(0, 0, 0, 1600)
    for (const [pos, opacity] of [
      [0, 0.24],
      [0.22, 0],
      [0.44, 0],
      [0.68, 0.45],
      [0.86, 0.7],
      [1, 0.84],
    ]) {
      shade.addColorStop(pos, 'rgba(' + color + ',' + opacity + ')')
    }
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, 1200, 1600)
    // Four-point glint and shop signature.
    ctx.save()
    ctx.translate(102, 105)
    ctx.fillStyle = cream
    ctx.beginPath()
    ctx.moveTo(0, -39)
    for (let i = 0; i < 4; i++) {
      ctx.quadraticCurveTo(2, -3, 39, 0)
      ctx.rotate(Math.PI / 2)
    }
    ctx.fill()
    ctx.restore()
    if (shop.name) text(shop.name, 166, 108, 44, cream, 964, 'left', true, 500)
    const hasInfo = !!(shop.contact || card.spec || qr || d.amount)
    const y = hasInfo ? 1044 : 1170
    const title = label || d.title
    ctx.save()
    ctx.shadowColor = '#3218204a'
    ctx.shadowBlur = width / 110
    if (label) {
      ctx.fillStyle = cream
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.font = 'italic 234px Georgia,"Times New Roman",serif'
      ctx.fillText(title, 70, y, 1050)
    } else text(title, 72, y, 158, cream, 1056, 'left', true, 600)
    const line = [label ? d.title : '', d.subtitle].filter(Boolean).join('   /   ')
    text(line, 83, y + 180, 65, cream, 1034, 'left', true, 500)
    ctx.restore()
    if (hasInfo) {
      const room = qr ? 810 : 1040
      rect(82, 1328, room, 2, '#fffaf078')
      const first = [d.amount ? '¥' + yuan(d.amount) : '', card.spec].filter(Boolean).join('   ·   ')
      if (first) text(first, 82, 1400, 62, cream, room, 'left', false, 550)
      if (shop.contact) text(shop.contact, 82, first ? 1493 : 1430, 43, cream, room, 'left', false, 450)
      if (qr) {
        rect(925, 1328, 193, 193, '#ffffff', 6)
        const k = 175 / Math.max(qr.width, qr.height)
        ctx.drawImage(
          qr,
          1021.5 - (qr.width * k) / 2,
          1424.5 - (qr.height * k) / 2,
          qr.width * k,
          qr.height * k,
        )
      }
    }
    const credit = [
      card.example ? '合成示例' : '',
      card.ai ? 'AI 辅助创作' : shop.watermark ? '呈光制作' : '',
    ]
      .filter(Boolean)
      .join('  ·  ')
    if (credit) text(credit, 1118, 1554, 27, '#fffaf0dc', 900, 'right', false, 400)
    return
  }
  // Edition 7 keeps the original photo as the focal point. Old works retain their layout.
  if ((d.photoCard?.edition === 7 || d.photoCard?.edition === 8) && art[0]) {
    const [paper, ink, soft, accent] = [
      ['#fff6f0', '#57241f', '#825548', '#b64228'],
      ['#fbfcff', '#112343', '#506483', '#2467db'],
      ['#101e31', '#fffdf8', '#cadaec', '#89ceff'],
      ['#121a27', '#ffffff', '#edf3ff', '#ffffff'],
      ['#f4f7f1', '#143d30', '#466457', '#206845'],
      ['#f8f6f1', '#302d2a', '#655b53', '#78472b'],
    ][style]
    const inset = style === 0 || style === 4 || style === 5
    const full = style === 3
    const x = 76
    rect(0, 0, 1200, 1600, paper)
    if (full) {
      photo(0, 0, 1200, 1600)
      const shade = ctx.createLinearGradient(0, 480, 0, 1570)
      shade.addColorStop(0, 'rgba(9,16,29,0)')
      shade.addColorStop(0.52, 'rgba(9,16,29,.76)')
      shade.addColorStop(1, 'rgba(9,16,29,.97)')
      ctx.fillStyle = shade
      ctx.fillRect(0, 480, 1200, 1120)
    } else if (style === 5) {
      const img = art[0]
      const fit = Math.min(1080 / img.width, 884 / img.height)
      ctx.drawImage(
        img,
        (1200 - img.width * fit) / 2,
        (970 - img.height * fit) / 2,
        img.width * fit,
        img.height * fit,
      )
    } else if (inset) {
      photo(56, 56, 1088, 852, style === 4 ? 100 : 14)
    } else {
      photo(0, 0, 1200, 933)
    }
    const center = style === 4 || style === 0
    const left = center ? 600 : x
    const align = center ? 'center' : 'left'
    text(d.title, left, 1068, 137, ink, 1046, align, false, 680)
    if (d.subtitle) text(d.subtitle, left, 1204, 49, soft, 1046, align, false, 460)
    ctx.globalAlpha = 0.22
    rect(x, 1284, 1048, 2, soft)
    ctx.globalAlpha = 1
    text(
      d.amount ? '¥' + yuan(d.amount) : '欢迎询价',
      x,
      1378,
      d.amount ? 82 : 57,
      accent,
      438,
      'left',
      false,
      650,
    )
    text(
      d.photoCard.spec || (d.amount ? '规格请咨询店主' : '私信了解规格与价格'),
      x,
      1466,
      35,
      soft,
      437,
      'left',
      false,
      450,
    )
    const right = qr ? 914 : 1124
    text(shop.name || '店铺推荐', right, 1378, 44, ink, right - 558, 'right')
    text(shop.contact || '欢迎私信', right, 1466, 36, soft, right - 558, 'right', false, 440)
    if (qr) {
      rect(944, 1327, 180, 180, '#fff', 8)
      const ratio = 162 / Math.max(qr.width, qr.height)
      ctx.drawImage(
        qr,
        1034 - (qr.width * ratio) / 2,
        1417 - (qr.height * ratio) / 2,
        qr.width * ratio,
        qr.height * ratio,
      )
    }
    const credit = [
      d.photoCard.example ? '合成示例' : '',
      d.photoCard.ai ? 'AI 辅助创作' : shop.watermark ? '呈光制作' : '',
    ]
      .filter(Boolean)
      .join('  ·  ')
    text(credit, 600, 1551, 25, soft, 680, 'center', false, 420)
    return
  }
  if (d.photoCard?.edition === 6 && art[0]) {
    const ivory = '#f8f3e6',
      vermilion = '#ae3f25'
    const [paper, pen, foil] = [
      ['#781d13', '#fff3d9', '#edc386'],
      [ivory, '#153e34', vermilion],
      ['#052e35', '#fff4d8', '#d9b573'],
      ['#182b27', '#fffdf6', '#ffe1a8'],
      ['#dfe8d2', '#153e32', '#a24424'],
      ['#f4f0e8', '#243746', '#9e482e'],
    ][style]
    const label = shop.name || '日 常 好 物'
    const hero = d.title.length <= 4 ? Array.from(d.title).join(' ') : d.title
    const rule = (x: number, y: number, w: number, c = pen) => rect(x, y, w, 2, c)
    const stamp = (x: number, y: number) => {
      rect(x, y, 57, 92, style === 0 ? '#f9d697' : vermilion, 6)
      text('食', x + 29, y + 25, 34, style === 0 ? paper : ivory, 46, 'center', true, 700)
      text('记', x + 29, y + 65, 34, style === 0 ? paper : ivory, 46, 'center', true, 700)
    }
    const emblem = (x: number, y: number) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.lineWidth = 3
      ctx.strokeStyle = foil
      for (let n = 0; n < 3; n++) {
        ctx.beginPath()
        ctx.moveTo(0, n * 10)
        ctx.bezierCurveTo(22, 15 + n * 10, 38, -15 + n * 10, 62, n * 10)
        ctx.stroke()
      }
      dot(32, -17, 10, foil)
      ctx.restore()
    }
    const header = () => {
      emblem(78, 83)
      text(label, 168, 90, 40, pen, 652, 'left', true, 700)
      text('S E A   /   P A N T R Y', 1122, 91, 24, pen, 298, 'right', false, 500)
      rule(78, 148, 1044, pen + '99')
    }
    const sub = (y: number, x = 600, align: CanvasTextAlign = 'center', max = 985) => {
      text(d.subtitle, x, y, 47, pen, max, align, true, 500)
    }
    rect(0, 0, 1200, 1600, paper)
    if (style === 1) {
      header()
      text(hero, 72, 278, 153, pen, 945, 'left', true, 800)
      stamp(1053, 214)
      sub(405, 80, 'left')
      photo(76, 490, 1048, 762)
      rule(76, 1275, 1048, foil)
    } else if (style === 2 || style === 0) {
      const festive = style === 0
      const grad = ctx.createRadialGradient(510, 440, 125, 580, 590, 1150)
      grad.addColorStop(0, festive ? '#bf3d25' : '#12515a')
      grad.addColorStop(1, paper)
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, 1200, 1600)
      waves(970, foil + '5c', 45)
      ctx.strokeStyle = foil
      ctx.lineWidth = 2
      ctx.strokeRect(36, 36, 1128, 1528)
      text(label, 600, 116, 41, foil, 810, 'center', true)
      for (const x of [88, 970]) rule(x, 116, 142, foil)
      if (festive) {
        text(hero, 600, 282, 168, pen, 990, 'center', true, 800)
        sub(438)
        ctx.beginPath()
        ctx.ellipse(600, 872, 512, 360, 0, 0, Math.PI * 2)
        ctx.stroke()
        ctx.save()
        ctx.beginPath()
        ctx.ellipse(600, 872, 499, 347, 0, 0, Math.PI * 2)
        ctx.clip()
        photo(101, 525, 998, 694)
        ctx.restore()
      } else {
        for (const r of [460, 450, 430]) ring(600, 661, r, foil, 2)
        ctx.save()
        ctx.beginPath()
        ctx.arc(600, 661, 441, 0, Math.PI * 2)
        ctx.clip()
        photo(159, 220, 882, 882)
        ctx.restore()
        rect(105, 936, 990, 303, paper, 6)
        text(hero, 600, 1051, 130, pen, 940, 'center', true, 800)
        sub(1186)
      }
      rule(94, 1282, 1012, foil)
    } else if (style === 3) {
      photo(0, 0, 1200, 1600)
      const grad = ctx.createLinearGradient(0, 0, 0, 1600)
      grad.addColorStop(0, '#091712ae')
      grad.addColorStop(0.29, '#09171200')
      grad.addColorStop(0.49, '#09171214')
      grad.addColorStop(0.79, '#091712d9')
      grad.addColorStop(1, '#091712fa')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, 1200, 1600)
      header()
      stamp(78, 842)
      text(hero, 69, 1055, 172, pen, 1052, 'left', true, 800)
      sub(1215, 78, 'left', 1040)
      rule(78, 1290, 1044, foil)
    } else if (style === 4) {
      photo(0, 0, 1200, 876)
      ctx.beginPath()
      ctx.moveTo(0, 882)
      ctx.bezierCurveTo(270, 751, 925, 751, 1200, 882)
      ctx.lineTo(1200, 1600)
      ctx.lineTo(0, 1600)
      ctx.fillStyle = paper
      ctx.fill()
      dot(600, 819, 70, paper)
      emblem(569, 810)
      text(label, 600, 923, 37, pen, 940, 'center', true)
      text(hero, 600, 1064, 145, pen, 1040, 'center', true, 800)
      sub(1206)
      rule(78, 1280, 1044)
    } else {
      header()
      const img = art[0],
        s = Math.min(1044 / img.width, 773 / img.height),
        w = img.width * s,
        h = img.height * s
      rect(78, 211, 1044, 773, '#e6e0d2')
      ctx.drawImage(img, 600 - w / 2, 597 - h / 2, w, h)
      text(hero, 74, 1100, 126, pen, 930, 'left', true, 800)
      stamp(1060, 1050)
      sub(1220, 78, 'left')
      rule(78, 1280, 1044)
    }
    const x = style === 2 || style === 0 ? 96 : 78,
      right = 1200 - x
    const action = d.amount ? '¥' + yuan(d.amount) : '欢迎询价'
    text(
      action,
      x,
      1385,
      d.amount ? 86 : 62,
      style === 3 || style === 0 || style === 2 ? foil : pen,
      465,
      'left',
      !d.amount,
      700,
    )
    text(
      d.photoCard.spec || (d.amount ? '规格请咨询店主' : '私信了解规格与价格'),
      x,
      1472,
      35,
      pen,
      480,
      'left',
      false,
      450,
    )
    const stop = right - (qr ? 173 : 0)
    const max = stop - x - 515
    text(shop.name || '店铺推荐', stop, 1378, 42, pen, max, 'right', true, 700)
    text(shop.contact || '欢迎私信', stop, 1454, 36, pen, max, 'right', false, 450)
    if (qr) {
      rect(right - 150, 1338, 150, 150, 'white')
      const s = 141 / Math.max(qr.width, qr.height)
      ctx.drawImage(
        qr,
        right - 75 - (qr.width * s) / 2,
        1413 - (qr.height * s) / 2,
        qr.width * s,
        qr.height * s,
      )
    }
    const mark = [
      d.photoCard.example ? '合成示例' : '',
      d.photoCard.ai ? 'AI 辅助创作' : shop.watermark ? '呈光制作' : '',
    ]
      .filter(Boolean)
      .join('   ·   ')
    text(mark, 600, 1531, 22, pen, 430, 'center', false, 400)
    return
  }
  const palette = [
    ['#97281e', '#ffebbc', '#f6c884'],
    ['#fcf5e4', '#17483d', '#bb5229'],
    ['#073f3e', '#f7deb0', '#eac583'],
    ['#ffdd69', '#132e50', '#bc3027'],
    ['#e5ead1', '#1c4d36', '#235c40'],
    ['#254354', '#fff5da', '#ffdda4'],
  ][style]
  const [bg, ink, accent] = palette
  const price = d.photoCard && !d.amount ? '欢迎询价' : '¥' + yuan(d.amount)
  const title = d.title
  const desc = d.photoCard ? [d.photoCard.spec || '店铺推荐'] : d.items.map((i) => i.name + ' ' + i.g + 'g')
  const brand = shop.name || (d.photoCard ? '日 常 好 物' : '店铺推荐')
  rect(0, 0, 1200, 1600, bg)
  if (style === 0) {
    const grd = ctx.createRadialGradient(600, 400, 60, 500, 550, 975)
    grd.addColorStop(0, '#cb492b')
    grd.addColorStop(1, '#811a18')
    ctx.fillStyle = grd
    ctx.fillRect(0, 0, 1200, 1600)
    for (let i = 0; i < 130; i++) {
      const x = (i * 143.7) % 1200,
        y = (i * i * 63.6) % 1200
      dot(x, y, 1 + (i % 4), '#ffd68666')
    }
    ring(600, 838, 398, accent, 2)
    ring(600, 838, 383, accent, 4)
    dot(1050, 143, 74, '#f9cf86')
    star(111, 165, 40, accent)
    text(brand, 600, 83, 36, ink, 680)
    text(title, 600, 242, 145, ink, 850, 'center', true, 800)
    text(d.subtitle, 600, 390, 37, ink, 910, 'center', true)
    photo(108, 472, 984, 676, 338)
    waves(1192, '#ffdb8766', 31)
    rect(0, 1222, 1200, 378, '#831f1b')
  } else if (style === 1) {
    photo(0, 397, 1200, 776)
    text(brand, 70, 78, 39, ink, 620, 'left')
    text('S E A   •   F A R E', 1130, 78, 29, ink, 410, 'right')
    rect(70, 120, 1060, 2, ink)
    text(title, 65, 239, 151, ink, 1030, 'left', true, 800)
    text(d.subtitle, 72, 349, 39, ink, 1050, 'left')
    dot(1030, 470, 115, '#bf542d')
    text('好 物', 1030, 473, 50, '#fff5dc', 184, 'center', true, 800)
  } else if (style === 2) {
    waves(70, '#d6bd7944')
    waves(1080, '#dfc78066')
    for (const i of [36, 46]) {
      ctx.strokeStyle = accent
      ctx.lineWidth = 2
      ctx.strokeRect(i, i, 1200 - 2 * i, 1600 - 2 * i)
    }
    text(brand, 600, 125, 39, ink, 800)
    dot(600, 674, 477, '#c89b5c')
    ring(600, 674, 489, accent)
    photo(136, 210, 928, 928, 464)
    rect(101, 974, 998, 195, bg, 10)
    text(title, 600, 1068, 132, ink, 935, 'center', true, 800)
    text(d.subtitle, 600, 1193, 36, ink, 990, 'center', true)
  } else if (style === 3) {
    rect(0, 0, 1200, 105, ink)
    text(brand, 69, 53, 43, bg, 730, 'left')
    text('SEA  •  MARKET', 1130, 54, 29, bg, 345, 'right')
    text(title, 58, 255, 186, ink, 1080, 'left', false, 900)
    photo(56, 404, 1088, 780, 50)
    ctx.save()
    ctx.translate(865, 408)
    ctx.rotate(-0.105)
    rect(-290, -62, 580, 124, accent, 56)
    text('今日推荐', 0, 0, 65, '#fff9e0', 520)
    ctx.restore()
    text(d.subtitle, 72, 1240, 37, ink, 1040, 'left')
  } else if (style === 4) {
    photo(0, 0, 1200, 840)
    rect(0, 745, 1200, 855, bg, 80)
    rect(0, 1200, 1200, 400, bg)
    dot(600, 749, 74, bg)
    star(600, 748, 46, ink)
    text(brand, 600, 858, 36, ink, 880)
    text(title, 600, 1004, 146, ink, 1040, 'center', true, 800)
    text(d.subtitle, 600, 1150, 40, ink, 1000, 'center', true)
    rect(86, 1210, 1028, 2, ink)
  } else {
    const bgImg = await load(coast)
    ctx.drawImage(
      bgImg,
      bgImg.width * 0.44,
      bgImg.height * 0.22,
      bgImg.width * 0.56,
      bgImg.height * 0.78,
      0,
      390,
      1200,
      520,
    )
    rect(0, 0, 1200, 404, '#fff2dc')
    text(brand, 600, 80, 37, bg)
    text(title, 600, 208, 145, bg, 1030, 'center', true, 850)
    text(d.subtitle, 600, 335, 38, bg, 1020)
    photo(64, 704, 1072, 474, 26)
    waves(1210, '#fff1d544', 19)
  }
  const footerY = style === 3 ? 1316 : 1282
  const split = desc.length > 2 ? Math.ceil(desc.length / 2) : desc.length
  const details = [desc.slice(0, split).join('   ·   '), desc.slice(split).join('   ·   ')].filter(Boolean)
  details.forEach((line, i) => text(line, 600, footerY + i * 55, 40, ink, 1035))
  const by = style === 2 ? 1455 : 1466
  text(price, 86, by, d.photoCard && !d.amount ? 81 : 118, accent, 396, 'left', false, 750)
  text(
    d.photoCard ? (d.amount ? '价格以确认规格为准' : '详情请联系店主') : '/ 盒  ·  ' + d.delivery,
    89,
    by + 79,
    30,
    ink,
    450,
    'left',
  )
  const right = qr ? 937 : 1110
  text(d.photoCard ? shop.name || '店铺推荐' : d.pack, right, by - 27, 37, ink, 430, 'right')
  text(shop.contact || '欢迎私信订购', right, by + 31, 34, ink, 435, 'right')
  if (qr) {
    rect(960, 1388, 154, 154, 'white')
    const k = 144 / Math.max(qr.width, qr.height)
    ctx.drawImage(qr, 1037 - (qr.width * k) / 2, 1465 - (qr.height * k) / 2, qr.width * k, qr.height * k)
  }
  const mark = [
    d.photoCard?.example || used.some((u) => u.startsWith(asset('/studio/'))) ? '图片为示意图' : '',
    d.photoCard?.ai ? 'AI 辅助创作' : shop.watermark ? (mobile ? '呈光制作' : '呈光 AI 制作') : '',
  ]
    .filter(Boolean)
    .join('   ·   ')
  if (mark) text(mark, 600, style === 2 ? 1526 : 1566, 21, ink, 305, 'center', false, 400)
}
