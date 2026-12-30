// Original vector product studies. Seeded pen strokes for fibres, folds, and scales.
const fs = require('node:fs')
let seed = 59
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const each = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
const pen = (d, c, w = 1, o = 1) =>
  '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" opacity="' + o + '"/>'
const fill = (d, c, stroke = '#734322', w = 1) =>
  '<path d="' + d + '" fill="' + c + '" stroke="' + stroke + '" stroke-width="' + w + '"/>'
const ellipse = (x, y, a, b, c, s = 'none') =>
  '<ellipse cx="' + x + '" cy="' + y + '" rx="' + a + '" ry="' + b + '" fill="' + c + '" stroke="' + s + '"/>'
const group = (x, y, r, s, body) =>
  '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ') scale(' + s + ')">' + body + '</g>'
const grad = (id, colors, x = 1, y = 0) =>
  '<linearGradient id="' +
  id +
  '" x2="' +
  x +
  '" y2="' +
  y +
  '">' +
  colors.map((c, i) => '<stop offset="' + i / (colors.length - 1) + '" stop-color="' + c + '"/>').join('') +
  '</linearGradient>'
function art(name, body) {
  let s =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 150" stroke-linecap="round" stroke-linejoin="round"><defs>' +
    grad('amber', ['#9e491d', '#f8b14f', '#ffdb87', '#de8232', '#9a401b']) +
    grad('face', ['#ffe6a9', '#ffce72', '#f29b49'], 0, 1) +
    grad('squid', ['#a7492e', '#e58b54', '#ffc289', '#d47a4c', '#a6492b']) +
    grad('leaf', ['#3c4a2c', '#8b9751', '#536332', '#2a3c24', '#636f3f']) +
    grad('gold', ['#bc631c', '#eb9d36', '#ffe992', '#efa638', '#c06526']) +
    '<radialGradient id="shadow"><stop stop-color="#522c0d" stop-opacity=".36"/><stop offset="1" stop-color="#704823" stop-opacity="0"/></radialGradient></defs>' +
    ellipse(120, 121, 106, 22, 'url(#shadow)') +
    body +
    '</svg>'
  fs.writeFileSync('app/public/art/' + name + '.svg', s.replace(/(\d+\.\d{2})\d+/g, '$1'))
}
function scallop(x, y, r, s) {
  return group(
    x,
    y,
    r,
    s,
    fill('M-35 -5 Q-37 6 -33 26 C-33 50 32 50 35 23 L35 -5Z', 'url(#amber)') +
      each(32, (i) => {
        let a = i * 2.15 - 33.3,
          b = Math.sqrt(1 - (a * a) / 1225)
        return pen(
          'M' + a + ' -4 q' + (rand() * 5 - 2) + ' 15 ' + (rand() * 4 - 2) + ' ' + (24 + b * 18 + rand() * 4),
          i % 3 ? '#a25223' : '#fff4ae',
          rand() * 1.8 + 0.35,
          0.65,
        )
      }) +
      ellipse(0, -4, 35.5, 22, 'url(#face)', '#af5927') +
      each(55, (i) => {
        let a = i * 0.114,
          b = rand() * 10
        return pen(
          'M' +
            Math.cos(a) * b +
            ' ' +
            (-4 + Math.sin(a) * b * 0.6) +
            ' Q' +
            (Math.cos(a) * 21 + 2) +
            ' ' +
            Math.sin(a) * 12 +
            ' ' +
            Math.cos(a) * 34 +
            ' ' +
            (Math.sin(a) * 21 - 4),
          i % 2 ? '#b55d26' : '#fff7c5',
          rand() * 1.7 + 0.4,
          0.67,
        )
      }) +
      each(40, () => {
        let a = rand() * 6.28,
          b = rand() * 29
        return ellipse(Math.cos(a) * b, Math.sin(a) * b * 0.6 - 4, rand() * 1.7 + 0.2, 1, '#b4682d77')
      }) +
      pen('M-34 -2Q-33 -23 0 -25Q27 -26 34 -10', '#fff1b6', 2),
  )
}
art(
  '干贝',
  scallop(57, 71, -23, 0.86) +
    scallop(111, 46, 10, 1.04) +
    scallop(177, 67, 23, 1) +
    scallop(140, 96, 13, 0.95) +
    scallop(80, 92, -14, 1.05),
)
function squid(x, y, r, s) {
  return group(
    x,
    y,
    r,
    s,
    fill('M-4 -49Q-55 -39 -34 -7L0 17L38 -10Q50 -49 2 -50Z', '#d07849') +
      each(10, (i) =>
        pen('M0 -47L' + (i % 2 ? 1 : -1) * (37 - i * 0.8) + ' ' + (-28 + i * 3), '#9d402b', 1, 0.6),
      ) +
      fill(
        'M0 -55C-16 -49 -30 -8 -29 16Q-29 28 -22 36L-6 32L-12 44L1 51L14 42L8 30L23 36C40 7 16 -41 0 -55Z',
        'url(#squid)',
      ) +
      each(24, (i) => {
        let a = (i - 12) * 2
        return pen(
          'M0 -51Q' + a + ' -22 ' + (a + rand() * 2) + ' ' + (28 + rand() * 5),
          i % 2 ? '#ffdba0' : '#8f3925',
          0.7 + rand(),
          0.48,
        )
      }) +
      each(130, () => {
        let a = rand() * 56 - 29
        return ellipse((rand() - 0.5) * (35 + a * 0.42), a, rand() * 1.1, 0.75, '#80391e77')
      }) +
      pen('M0 -47Q-3 9 1 37', '#ffe5b7', 2) +
      each(8, (i) => {
        let a = i * 3 - 10,
          b = rand() * 25 + 49
        let d =
          'M' +
          a +
          ' 39 C' +
          a * 2 +
          ' 56 ' +
          (a * 2 - 10) +
          ' ' +
          b +
          ' ' +
          (a * 2 + 4) +
          ' ' +
          b +
          'q7 -4 0 -7'
        return pen(d, '#8f3d25', 3.7) + pen(d, '#f0a168', 1.8)
      }) +
      ellipse(-8, 39, 3, 4, '#602e1d'),
  )
}
art('鱿鱼干', squid(72, 73, 57, 1.03) + squid(115, 63, 43, 1.12) + squid(162, 74, 34, 1.12))
function kelp(x, y, r, s, dark = false) {
  return group(
    x,
    y,
    r,
    s,
    fill(
      'M-63 -20Q-55 -17 -47 -22T-22 -20T5 -21T30 -21T55 -23Q72 -20 66 14Q57 24 48 18T27 20T0 18T-25 19T-53 21Q-68 15 -63 -20Z',
      dark ? '#3c4a29' : 'url(#leaf)',
      '#29341f',
    ) +
      each(20, (i) => {
        let a = i * 1.8 - 18
        return pen(
          'M-61 ' +
            a +
            ' C-36 ' +
            (a - 7) +
            ' -23 ' +
            (a + 8) +
            ' 4 ' +
            a +
            ' S38 ' +
            (a + rand() * 12 - 6) +
            ' 62 ' +
            a,
          i % 3 ? '#213322' : '#c8c875',
          rand() + 0.5,
          0.54,
        )
      }) +
      each(65, () => ellipse(rand() * 114 - 55, rand() * 31 - 15, 1.6, 0.6, '#e6dc9777')) +
      fill('M-9 -22L5 -21L8 20L-6 19Z', '#d7ac6e') +
      each(5, (i) => pen('M' + (i * 3 - 9) + ' -20l3 38', '#966132', 0.9)),
  )
}
art('海带干', kelp(101, 70, -31, 1.1, true) + kelp(142, 66, 13, 1.06) + kelp(111, 94, -13, 1.18))
function maw(x, y, r, s) {
  return group(
    x,
    y,
    r,
    s,
    fill(
      'M0 -62C-18 -61 -16 -26 -25 -9Q-27 23 -15 41L-10 48L-3 45L4 56L12 46L17 46C31 18 15 -54 0 -62Z',
      'url(#gold)',
      '#a95820',
    ) +
      each(18, (i) =>
        pen(
          'M0 -57Q' + (i * 3.3 - 30) + ' -16 ' + (i * 1.6 - 14) + ' 42',
          i % 2 ? '#fff4bc' : '#b65d1b',
          rand() * 2,
          0.6,
        ),
      ) +
      each(90, () => ellipse(rand() * 27 - 14, rand() * 64 - 28, rand() * 2, rand() * 2.5, '#fff4b877')) +
      pen('M2 -37Q-9 8 2 32', '#fff4cc', 3, 0.75),
  )
}
art('花胶', maw(76, 75, 51, 1.1) + maw(120, 70, 34, 1.18) + maw(162, 77, 25, 1.04))
art(
  '虾皮',
  each(85, (i) => {
    let a = rand() * 6.28,
      b = Math.sqrt(rand()) * 87
    return group(
      120 + Math.cos(a) * b,
      80 + Math.sin(a) * b * 0.46,
      rand() * 360,
      0.6 + rand() * 0.5,
      fill(
        'M-17 -7Q16 -21 14 2Q10 14 -5 10L-12 15L-12 6Q18 6 -7 -3Z',
        i % 2 ? '#ffd99b' : '#ffebc7',
        '#b8703f',
      ) +
        ellipse(-6, -7, 1.8, 1.8, '#543c30') +
        pen('M-11 -7Q-20 -15 -24 2M0 -10L-3 -4M5 -11L1 -3M10 -8L4 -2', '#cc733c', 0.95),
    )
  }),
)
art(
  '紫菜',
  each(7, (i) =>
    group(
      120,
      105 - i * 7,
      (i % 2) * 7 - 5,
      1,
      ellipse(0, 0, 81, 34, '#39333e', '#262331') +
        each(145, () => {
          let a = rand() * 6.28,
            b = rand() * 76
          return pen(
            'M' + Math.cos(a) * b + ' ' + Math.sin(a) * b * 0.4 + 'q10 8 7 -2t-8 4',
            rand() > 0.5 ? '#817380' : '#171926',
            2,
            0.75,
          )
        }),
    ),
  ),
)
