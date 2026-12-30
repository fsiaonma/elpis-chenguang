// Composition coordinates are half-resolution. All app screenshots are first-party captures.
const cv = document.querySelector('canvas'),
  c = cv.getContext('2d', { alpha: false })
c.scale(2, 2)
c.imageSmoothingEnabled = true
c.imageSmoothingQuality = 'high'
const art = {},
  ink = '#073f37',
  ivory = '#fcf7eb',
  amber = '#ffd58b',
  orange = '#b74626',
  jade = '#096456',
  pale = '#daf3e7',
  dark = '#053932'
const sans = '"PingFang SC","Microsoft YaHei",sans-serif',
  serif = '"Songti SC",serif'
let copy = ''
window.setup = async (files, words) => {
  copy = words
  await Promise.all(
    Object.entries(files).map(async ([key, uri]) => {
      const im = new Image()
      im.src = uri
      await im.decode()
      art[key] = im
    }),
  )
}
const clamp = (n) => Math.max(0, Math.min(1, n))
const ease = (t) => 1 - (1 - clamp(t)) ** 3
const smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t))
const mix = (x, y, k) => x + (y - x) * k
function local(fn) {
  c.save()
  fn()
  c.restore()
}
function group(x, y, rot, scale, fn) {
  local(() => {
    c.translate(x, y)
    c.rotate(rot)
    c.scale(scale, scale)
    fn()
  })
}
function fade(a, fn) {
  if (a <= 0) return
  local(() => {
    c.globalAlpha *= clamp(a)
    fn()
  })
}
function rect(x, y, w, h, r = 0) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
}
function fill(x, y, w, h, q, r = 0) {
  c.fillStyle = q
  rect(x, y, w, h, r)
  c.fill()
}
function line(x, y, x1, y1, color, width = 1) {
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x1, y1)
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}
function ring(x, y, r, q, w = 2, f = false) {
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.lineWidth = w
  if (f) {
    c.fillStyle = q
    c.fill()
  } else {
    c.strokeStyle = q
    c.stroke()
  }
}
function font(size, bold = 500, f = sans) {
  c.font = bold + ' ' + size + 'px ' + f
}
function txt(t, x, y, size, color = ink, bold = 500, align = 'left', f = sans, max = 490) {
  font(size, bold, f)
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillStyle = color
  c.fillText(t, x, y, max)
}
function center(t, y, size, col = ink, b = 600, f = sans, max = 490) {
  txt(t, 270, y, size, col, b, 'center', f, max)
}
function wrap(t, x, y, max, size, dy, col = ink) {
  font(size, 500)
  let row = ''
  for (let z of t) {
    if (z === '\n' || (c.measureText(row + z).width > max && !'，。！？'.includes(z))) {
      txt(row, x, y, size, col)
      row = ''
      y += dy
    }
    if (z !== '\n') row += z
  }
  if (row) txt(row, x, y, size, col)
  return y
}
function image(k, x, y, w, h, r = 0, mode = 'fit') {
  const i = art[k]
  local(() => {
    rect(x, y, w, h, r)
    c.clip()
    if (mode === 'cover') {
      const ratio = Math.max(w / i.width, h / i.height),
        a = i.width * ratio,
        b = i.height * ratio
      c.drawImage(i, x + (w - a) / 2, y + (h - b) / 2, a, b)
    } else c.drawImage(i, x, y, w, h)
  })
}
function shadow(fn, blur = 22, dy = 9, col = '#022f2a38') {
  local(() => {
    c.shadowColor = col
    c.shadowOffsetY = dy * 2
    c.shadowBlur = blur * 2
    fn()
  })
}
function gradient(y0, y1, a, b) {
  const q = c.createLinearGradient(0, y0, 0, y1)
  q.addColorStop(0, a)
  q.addColorStop(1, b)
  return q
}
function waves(y, t, col) {
  local(() => {
    c.strokeStyle = col
    c.lineWidth = 1
    for (let n = 0; n < 26; n++) {
      const h = n * 8 + Math.sin(0.9 * t) * 14
      c.beginPath()
      c.moveTo(-130, y + h)
      c.bezierCurveTo(155, y + h - 240 + n * 3, 240, y + h + 155, 655, y + h - 120 - n * 3)
      c.stroke()
    }
  })
}
function label(s, x, y, w, bg, fg, size = 15) {
  fill(x, y, w, 31, bg, 16)
  txt(s, x + w / 2, y + 15.5, size, fg, 600, 'center')
}
function brand(d = false) {
  fill(32, 42, 43, 43, ink, 14)
  image('fish', 35, 46, 37, 35)
  txt('呈光', 84, 62, 28, d ? ivory : ink, 900, 'left', serif)
  txt('S E A F L O W', 149, 63, 12, d ? amber : jade, 700, 'left', 'Arial')
}
function bg(t, night) {
  fill(
    0,
    0,
    540,
    960,
    night ? gradient(0, 960, '#0a584c', '#022e2a') : gradient(0, 960, '#fff9ee', '#f6efe0'),
  )
  waves(605, night ? t : 0, night ? '#95d6b82d' : '#14706027')
}
function header(t, n, head, sub, kicker) {
  bg(t, false)
  brand()
  label(
    ['', '01   拍商品', '02   核对品名', '03   图文生成', '04   发朋友圈'][n],
    369,
    46,
    138,
    ink,
    ivory,
    16,
  )
  line(33, 100, 507, 100, '#12443432')
  txt(head, 31, 144, 42, ink, 900, 'left', serif, 478)
  txt(sub, 32, 193, 21, '#8b4125', 600, 'left', sans, 476)
  for (let i = 0; i < 4; i++) {
    const a = [2.32, 5.56, 11.6, 19.86, 25.38],
      x = 38 + i * 118
    fill(x, 865, 108, 4, '#0a49382e', 2)
    const len = clamp((t - a[i]) / (a[i + 1] - a[i])) * 108
    if (len > 0) fill(x, 865, len, 4, i === n - 1 ? '#bf522e' : jade, 2)
  }
  center(kicker || '合成商品示例  ·  操作与等待已剪辑', 900, 16, '#506961', 500)
}
function phone(fn, move = 0) {
  group(270, 535 + move, 0, 1, () => {
    shadow(() => fill(-225, -311, 450, 622, '#073b36', 34), 17, 10)
    fill(-223, -309, 446, 618, '#285c52', 33)
    fill(-220, -306, 440, 612, '#052a27', 31)
    rect(-215, -301, 430, 602, 26)
    c.clip()
    c.translate(-215, -301)
    c.scale(430 / 390, 430 / 390)
    fill(0, 0, 390, 546, '#fcfcf9')
    fn()
  })
}
function focus(x, y, w, h, k, dim = 0.26) {
  fade(k, () => {
    c.beginPath()
    c.rect(-100, -200, 620, 1250)
    c.roundRect(x, y, w, h, 13)
    c.fillStyle = 'rgba(2,28,24,' + dim + ')'
    c.fill('evenodd')
    rect(x, y, w, h, 13)
    c.strokeStyle = '#ffb85d'
    c.lineWidth = 2.6
    c.stroke()
  })
}
function tap(x, y, t, at, d = 0.5) {
  const f = (t - at) / d
  if (f < 0 || f > 1) return
  fade(Math.min(1, 6 * f, 3 * (1 - f)), () => {
    ring(x, y, 12 + ease(f) * 23, '#ffca72', 3.3)
    ring(x, y, 17 - 5 * Math.sin(Math.PI * f), '#ffffff', 1, true)
    ring(x, y, 13 - 5 * Math.sin(Math.PI * f), '#ff933b', 1, true)
  })
}
function scroll(k, off = 0) {
  image(k, 0, -off, 390, 780)
}
function poster(k, x, y, w, rot, a = 1) {
  group(x, y, rot, a, () => {
    const h = (w * 4) / 3
    shadow(() => fill(-w / 2 - 5, -h / 2 - 5, w + 10, h + 10, 'white', 4), 21, 12, '#001c2257')
    image(k, -w / 2, -h / 2, w, h)
  })
}
function opening(t) {
  bg(t, true)
  brand(true)
  txt('海产干货商家试用', 507, 63, 16, '#d3eee0', 500, 'right')
  line(35, 104, 505, 104, '#ebeedb50')
  center('一张商品照', 176, 58, ivory, 900, serif)
  center('配好今天的朋友圈', 250, 54, amber, 900, serif)
  center('AI 做海报   ·   写文案', 319, 24, ivory, 500)
  const u = ease(t / 0.75)
  poster('art2', 174 + 18 * (1 - u), 552 + 65 * (1 - u), 239, -0.145 - 0.02 * t, 0.93 + 0.07 * u)
  poster('art0', 340 + 45 * (1 - u), 577 + 102 * (1 - u), 258, 0.106 + 0.011 * t, 0.9 + 0.1 * u)
  const a = ease((t - 0.25) / 0.6)
  group(112, 713 + 40 * (1 - a), -0.075, 0.86 + 0.14 * a, () => {
    shadow(() => fill(-73, -62, 146, 124, '#fff', 5), 13, 5)
    image('pic', -67, -56, 134, 93, 0, 'cover')
    txt('商品原图', 0, 48, 14, ink, 600, 'center')
  })
  center('拍一张，跟着试一次', 837, 27, ivory, 600)
  center('呈光手机版   /   合成干贝示例', 901, 16, '#cde2d5', 500)
}
function camera(t) {
  const u = t - 3.82
  fill(0, 0, 390, 546, '#121514')
  image('pic', 0, 39, 390, 373, 0, 'cover')
  for (const x of [130, 260]) line(x, 39, x, 412, '#ffffff42')
  for (const y of [163, 288]) line(0, y, 390, y, '#ffffff42')
  const scale = 1.25 - 0.25 * ease(u / 0.45)
  group(195, 228, 0, scale, () => {
    for (const x of [-1, 1])
      for (const y of [-1, 1]) {
        line(x * 95, y * 92, x * 95, y * 66, '#ffdd71', 3)
        line(x * 95, y * 92, x * 69, y * 92, '#ffdd71', 3)
      }
  })
  txt('1×', 195, 386, 15, amber, 600, 'center')
  txt('照片', 195, 436, 16, amber, 600, 'center')
  txt('视频', 128, 436, 15, 'white', 400, 'center')
  txt('人像', 262, 436, 15, 'white', 400, 'center')
  ring(195, 492, 33, 'white', 3)
  ring(195, 492, 28, 'white', 0, true)
  txt('取消', 47, 492, 17, 'white', 500, 'center')
  txt('相机', 195, 19, 14, 'white', 500, 'center')
  tap(195, 492, t, 4.79, 0.47)
  fade(1 - Math.abs(t - 5.13) / 0.14, () => fill(0, 0, 390, 546, 'white'))
  if (t > 5.17)
    fade(ease((t - 5.17) / 0.17), () => {
      fill(0, 412, 390, 134, '#171a19')
      txt('重拍', 26, 488, 17, 'white')
      txt('使用照片', 365, 488, 18, amber, 600, 'right')
    })
  tap(338, 488, t, 5.31, 0.3)
}
function publish(t) {
  fill(0, 0, 390, 546, '#ffffff')
  if (t < 21.54) {
    fill(0, 0, 390, 546, '#161b19')
    txt('取消', 18, 36, 16, '#fff')
    txt('最近项目', 196, 36, 18, 'white', 600, 'center')
    ;['art0', 'pic', 'art2'].forEach((s, i) => image(s, 131 * i, 84, 128, 128, 0, 'cover'))
    ring(108, 104, 13, 'white', 1.8)
    if (t >= 20.58) {
      ring(108, 104, 13, '#08b859', 0, true)
      txt('1', 108, 104, 16, 'white', 600, 'center')
    }
    tap(108, 104, t, 20.23, 0.5)
    if (t > 20.58) fade(ease((t - 20.58) / 0.3), () => image('art0', 113, 234, 164, 219))
    fill(280, 480, 94, 42, t >= 20.58 ? '#07ab58' : '#355b48', 7)
    txt('完成', 327, 501, 17, 'white', 600, 'center')
    tap(331, 502, t, 21.12, 0.48)
  } else if (t < 23.86) {
    txt('取消', 18, 35, 17, '#313733')
    txt('朋友圈', 196, 34, 18, '#17261e', 600, 'center')
    fill(304, 15, 71, 39, '#07b35b', 7)
    txt('发表', 340, 35, 17, 'white', 600, 'center')
    const pasted = t >= 22.18
    if (pasted) {
      wrap(copy.split('\n')[0], 25, 104, 328, 18, 29, '#171e1b')
      txt('每袋 100 克', 25, 208, 17, '#333')
    } else {
      txt('这一刻的想法…', 26, 105, 18, '#9ea5a1')
      line(24, 92, 24, 117, '#0abb60', 2)
      fill(33, 34, 72, 40, '#2e3532', 8)
      txt('粘贴', 69, 54, 16, 'white', 550, 'center')
      tap(70, 55, t, 21.77, 0.46)
    }
    const top = pasted ? 246 : 156
    image('art0', 26, top, 146, 146, 3, 'cover')
    fill(183, top, 146, 146, '#f1f2f1', 3)
    line(236, top + 73, 276, top + 73, '#8d9692', 2)
    line(256, top + 53, 256, top + 93, '#8d9692', 2)
    line(25, 435, 367, 435, '#ddd')
    txt('提醒谁看', 25, 460, 16, '#343f3b')
    line(25, 486, 367, 486, '#ddd')
    txt('谁可以看', 25, 511, 16, '#343f3b')
    txt('公开', 357, 511, 16, '#586a60', 400, 'right')
    tap(340, 35, t, 23.39, 0.5)
  } else {
    fill(0, 0, 390, 59, '#f7f7f7')
    txt('朋友圈', 195, 32, 18, '#181d1c', 600, 'center')
    fill(15, 82, 46, 46, ink, 7)
    image('fish', 18, 87, 40, 37)
    txt('拾光小店', 76, 95, 18, '#516887', 600)
    const last = wrap(copy.split('\n')[0], 76, 128, 285, 16.5, 25, '#202725')
    txt('每袋 100 克', 76, last + 30, 16, '#202725')
    image('art0', 76, last + 54, 156, 208)
    txt('刚刚', 76, last + 286, 14, '#778781')
  }
}
function final(t) {
  bg(t, true)
  group(270, 122, 0, 1, () => {
    image('fish', -112, -28, 65, 60)
    txt('呈光', -37, -10, 42, ivory, 900, 'left', serif)
    txt('S E A F L O W', -35, 23, 12, amber, 600, 'left', 'Arial')
  })
  center('用自家货照，试做一张', 235, 43, ivory, 900, serif, 480)
  center('不用安装，也不用注册', 295, 22, amber, 500)
  fill(94, 353, 352, 352, 'white', 20)
  image('qr', 104, 363, 332, 332)
  center('暂停截屏，微信扫码', 763, 30, ivory, 700)
  center('打开「扫一扫」，从相册选截图', 813, 20, '#d7ede3', 500)
  line(86, 864, 454, 864, '#d9efe340')
  center('呈光   ·   海产干货商家试用', 901, 16, '#c4ded2', 500)
}
window.draw = (t) => {
  if (t < 2.32) opening(t)
  else if (t < 25.38) {
    const block = (n, h, s, func, k) => {
      header(t, n, h, s, k)
      phone(func)
    }
    if (t < 3.82)
      block(1, '点「拍照做海报」', '也可以从相册选一张现成的照片', () => {
        scroll('home')
        focus(36, 232, 178, 60, smooth((t - 2.66) / 0.3))
        tap(127, 264, t, 3.32)
      })
    else if (t < 5.56)
      block(
        1,
        '拍清楚一款干货',
        '让干贝占满画面，避开订单和人脸',
        () => camera(t),
        '拍照操作示意   ·   合成干贝示例',
      )
    else if (t < 6.99)
      block(2, '先确认，再让 AI 识图', '只发预览里的缩略图，也可选本机处理', () => {
        scroll('permit', 107)
        focus(24, 436, 342, 58, ease((t - 5.9) / 0.25))
        tap(193, 466, t, 6.52)
      })
    else if (t < 7.46) block(2, 'AI 正在看图', '识别过程已加速', () => scroll('loading'))
    else if (t < 9.45)
      block(2, '认出来了，是干贝', '核对一下，品名不准可以直接改', () => {
        scroll('identified', 77)
        focus(24, 366, 342, 59, smooth((t - 7.83) / 0.48), 0.17)
      })
    else if (t < 11.56)
      block(2, '补上规格，选个语气', '这次选「日常分享」，价格可以留空', () => {
        scroll('details', 102)
        focus(24, 424, 342, 60, ease((t - 10.39) / 0.37))
        tap(194, 454, t, 11.07)
      })
    else if (t < 12.02) block(3, '正在制作图文', '海报用你拍的照片', () => scroll('writing'))
    else if (t < 14.84)
      block(3, '六种版式，挑你喜欢的', '点一下，试试另一种配色和排版', () => {
        const off = 113 + smooth((t - 13.85) / 0.92) * 81
        scroll('style2', off)
        fade(smooth((t - 13.11) / 0.22), () => scroll('style0', off))
        tap(54, 434, t, 12.83, 0.49)
        tap(75, 489, t, 14.39, 0.48)
      })
    else if (t < 17.07)
      block(3, '朋友圈文案也写好了', '按自己的口吻改一改，或点「换一版」', () => {
        scroll('words', 125)
        focus(22, 103, 346, 169, smooth((t - 15.2) / 0.35), 0.11)
      })
    else if (t < 18.18)
      block(3, '一键复制，打开海报', '先把文案复制好', () => {
        scroll('style0', 179)
        focus(20, 420, 350, 59, 0.9)
        tap(202, 449, t, 17.64)
      })
    else if (t < 19.86)
      block(
        3,
        '长按海报，保存图片',
        '文案已经复制，接下来去朋友圈',
        () => {
          fill(0, 0, 390, 546, '#102c28')
          local(() => {
            rect(0, 27, 390, 492)
            c.clip()
            scroll('save', 95)
          })
          tap(211, 284, t, 18.35, 0.88)
          const f = ease((t - 19.01) / 0.25)
          fade(f, () => {
            fill(0, 0, 390, 546, '#0003')
            fill(14, 456 + (1 - f) * 100, 362, 71, 'white', 13)
            txt('保存图片', 195, 492, 20, ink, 600, 'center')
            tap(196, 491, t, 19.46, 0.42)
          })
        },
        '合成商品示例   ·   长按菜单为操作示意',
      )
    else if (t < 21.54)
      block(
        4,
        '去朋友圈，选刚存的图',
        '打开微信，进入「发现」里的朋友圈',
        () => publish(t),
        '微信朋友圈操作示意   ·   需手动发布',
      )
    else if (t < 23.86)
      block(
        4,
        '粘贴文案，核对后发表',
        '确认图片、规格和可见范围',
        () => publish(t),
        '微信朋友圈操作示意   ·   需手动发布',
      )
    else
      block(
        4,
        '图文一起，发到朋友圈',
        '这款干贝，今天就这样介绍',
        () => publish(t),
        '朋友圈发布效果示意   ·   未实际发送',
      )
  } else final(t)
}
