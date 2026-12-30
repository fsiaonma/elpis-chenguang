const { chromium } = require('playwright-core')
const fs = require('node:fs'),
  { spawn } = require('node:child_process'),
  { once } = require('node:events')
const sharp = require('sharp')
const cache = '.cache/demo30/'
const out = 'releases/鲜潮-拍照做海报发朋友圈-30秒.mp4'
const ffmpeg = '.cache/tools/node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg'
const fps = 30
function uri(file, type = 'png') {
  return 'data:image/' + type + ';base64,' + fs.readFileSync(file).toString('base64')
}
async function main() {
  const b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--disable-background-networking', '--disable-gpu'],
  })
  try {
    const p = await b.newPage({ viewport: { width: 540, height: 960 } })
    await p.setContent('<!doctype html><meta charset=utf-8><canvas width="1080" height="1920"></canvas>')
    await p.addScriptTag({ path: 'scripts/demo30/frame.js' })
    const files = {
      fish: uri('app/public/fish.svg', 'svg+xml'),
      pic: uri('.cache/v06/client/sample.jpg', 'jpeg'),
      qr: uri('promo/v11/01-可转发给商家/1-微信私聊/体验二维码.png'),
    }
    for (const f of [
      'home',
      'permit',
      'loading',
      'identified',
      'details',
      'writing',
      'style2',
      'style0',
      'words',
      'save',
      'art0',
      'art2',
    ])
      files[f] = uri(cache + f + '.png')
    await p.evaluate(({ files, words }) => window.setup(files, words), {
      files,
      words: JSON.parse(fs.readFileSync(cache + 'meta.json')).copy,
    })
    const frame = async (t) =>
      Buffer.from(
        await p.evaluate((time) => {
          window.draw(time)
          return document.querySelector('canvas').toDataURL('image/jpeg', 0.945).split(',')[1]
        }, t),
        'base64',
      )
    if (!process.argv.includes('--movie')) {
      const sample = [
        1.4, 3.58, 4.89, 6.77, 8.65, 10.8, 12.5, 14.68, 16, 17.46, 18.8, 19.52, 20.94, 23.4, 24.61, 28,
      ]
      for (let i = 0; i < 2; i++) {
        const imgs = []
        for (const [j, t] of sample.slice(i * 8, i * 8 + 8).entries()) {
          const bytes = await frame(t)
          const input = await sharp(bytes).resize(302).jpeg({ quality: 92 }).toBuffer()
          imgs.push({ input, left: (j % 4) * 305, top: Math.floor(j / 4) * 540 })
        }
        await sharp({ create: { width: 1217, height: 1077, channels: 3, background: '#777' } })
          .composite(imgs)
          .jpeg({ quality: 94 })
          .toFile('evidence/demo30/layout' + i + '.jpg')
      }
      return
    }
    const music = cache + fs.readdirSync(cache).find((x) => x.startsWith('music-') && x.endsWith('.wav'))
    const enc = spawn(
      ffmpeg,
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-f',
        'image2pipe',
        '-framerate',
        String(fps),
        '-vcodec',
        'mjpeg',
        '-i',
        'pipe:0',
        '-i',
        music,
        '-vf',
        'scale=in_range=full:out_range=limited:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
        '-color_primaries',
        'bt709',
        '-color_trc',
        'bt709',
        '-colorspace',
        'bt709',
        '-vcodec',
        'libx264',
        '-preset',
        'fast',
        '-threads',
        '5',
        '-crf',
        '16',
        '-maxrate',
        '5200k',
        '-bufsize',
        '7200k',
        '-profile:v',
        'high',
        '-level',
        '4.1',
        '-g',
        '60',
        '-codec:a',
        'aac',
        '-ar',
        '48000',
        '-b:a',
        '160k',
        '-af',
        'afade=t=in:st=0:d=0.07,afade=t=out:st=29.6:d=0.4',
        '-movflags',
        '+faststart',
        '-t',
        '30',
        '-metadata',
        'title=鲜潮 · 拍张干货照，做海报发朋友圈',
        out,
      ],
      { stdio: ['pipe', 'ignore', 'inherit'] },
    )
    const finished = once(enc, 'close')
    let last = '',
      buf
    for (let i = 0; i < 30 * fps; i++) {
      const t = i / fps
      const hold = [
        [2.33, 2.65],
        [3, 3.31],
        [4.31, 4.78],
        [5.57, 5.89],
        [6.17, 6.51],
        [7.49, 7.82],
        [8.35, 9.44],
        [9.46, 10.38],
        [10.8, 11.06],
        [12.04, 12.82],
        [13.37, 13.84],
        [14.86, 15.19],
        [15.59, 17.06],
        [17.08, 17.63],
        [19.88, 20.22],
        [20.94, 21.1],
        [22.25, 23.38],
        [23.89, 25.36],
        [25.39, 31],
      ].findIndex(([a, b]) => t >= a && t < b)
      const key = hold < 0 ? 't' + t : 'hold' + hold
      if (last !== key) {
        buf = await frame(t)
        last = key
      }
      if (!enc.stdin.write(buf)) await once(enc.stdin, 'drain')
      if (i % 150 === 0) console.log('frames', i)
    }
    enc.stdin.end()
    const [code] = await finished
    if (code) throw Error('encoder ' + code)
    console.log(out, fs.statSync(out).size)
  } finally {
    await b.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
