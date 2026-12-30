const { chromium } = require('playwright-core')
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const root = 'http://localhost:' + (process.env.PORT || 8041)
const ffmpeg = path.resolve('.cache/tools/node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg')
const movie = '.cache/movie'
const shell = `<!doctype html><meta charset=utf-8><style>
*{box-sizing:border-box}body{margin:0;color:#fcf6df;background:radial-gradient(ellipse at 15% 90%,#23675b,transparent 70%),#053c37;font:15px "PingFang SC";text-align:center}
header{margin:28px auto 0;display:flex;align-items:center;width:444px;font-weight:650;font-size:20px;gap:7px;letter-spacing:2px}header img{width:34px}header span{font:700 11px Arial;letter-spacing:2px;color:#f5cd85}header b{margin-left:auto;font:600 14px "PingFang SC";letter-spacing:1px;color:#b8d4c8}
h1{font:900 31px "Songti SC";letter-spacing:1px;margin:13px 0 20px;line-height:42px}
iframe{display:block;margin:auto;border:5px solid #ffeac4;width:400px;height:766px;border-radius:25px;background:#fffffc;box-shadow:0 20px 45px #00241f66}
footer{color:#dce6d9;letter-spacing:1.3px;margin-top:17px;font-size:13px}
#cursor{position:fixed;z-index:9;border:3px solid #ff8531;background:#ffbd743b;border-radius:100%;transform:translate(-50%,-50%);pointer-events:none;display:none}
#last{position:fixed;inset:0;background:#063b37;display:none;padding-top:68px}
#last h1{font-size:38px;margin:22px auto 20px}#last p{letter-spacing:2px;font-size:18px;color:#ffdd9b}
#last img{width:316px;box-shadow:0 10px 45px #001e1b88;border-radius:8px;position:absolute;top:298px;left:112px}
#last img:nth-of-type(1){transform:translate(-82px,-17px) rotate(-10deg)}
#last img:nth-of-type(2){transform:translate(82px,-17px) rotate(10deg)}
#last strong{position:absolute;bottom:109px;left:0;width:100%;font:700 26px "Songti SC"}#last small{position:absolute;bottom:60px;left:0;width:100%;color:#b8d4c8;font-size:14px;letter-spacing:1px}
</style><header><img src="/fish.svg">鲜潮 <span>SEAFLOW</span><b>海产干货商家用</b></header>
<h1 id="title">一句话，做一套商品推广</h1><iframe src="/view/sea"></iframe>
<footer>合成样例 · 本机 AI 实录 · 操作与等待已剪辑</footer><div id="cursor"></div>
<section id="last"><p>鲜 潮　 /　 S E A F L O W</p><h1>今天，想推什么好货？</h1><p>选品核价　·　海报设计　·　微信文案</p><img><img><img><strong>用你店里的一批货，试做一张</strong><small>Mac 本机体验版　/　图中商品与价格为合成示例</small></section>`
async function main() {
  fs.mkdirSync(movie, { recursive: true })
  const b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--disable-background-networking'],
  })
  let n = 0,
    duration = 0,
    list = '',
    last
  try {
    const ctx = await b.newContext({
      viewport: { width: 540, height: 960 },
      deviceScaleFactor: 2,
      acceptDownloads: true,
    })
    await ctx.addInitScript(() =>
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async (t) => (window.testCopy = t) },
      }),
    )
    const page = await ctx.newPage()
    await page.route('**/film', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: shell }))
    await page.goto(root + '/film', { waitUntil: 'networkidle' })
    const f = page.frames()[1],
      el = (s) => f.locator(s)
    await el('.sf-gallery canvas[data-ready=true]').first().waitFor()
    if ((await el('.mode').innerText()) !== '本机 AI') throw Error('请启用本机模型')
    const label = (t) => page.locator('#title').evaluate((e, t) => (e.textContent = t), t)
    async function shot(sec) {
      last = String(n++).padStart(4, '0') + '.jpg'
      await page.screenshot({
        path: movie + '/' + last,
        type: 'jpeg',
        quality: 93,
        animations: 'disabled',
        caret: 'hide',
      })
      list += 'file ' + last + '\nduration ' + sec + '\n'
      duration += sec
    }
    async function tap(locator) {
      const { x, y, width, height } = await locator.boundingBox()
      for (const size of [54, 42, 32, 22]) {
        await page
          .locator('#cursor')
          .evaluate(
            (e, [x, y, size]) =>
              Object.assign(e.style, {
                left: x + 'px',
                top: y + 'px',
                width: size + 'px',
                height: size + 'px',
                display: 'block',
              }),
            [x + width / 2, y + height / 2, size],
          )
        await shot(0.08)
      }
      await page.locator('#cursor').evaluate((e) => (e.style.display = 'none'))
      await locator.click()
    }
    async function scroll(target, offset) {
      const [start, end] = await target.evaluate(
        (e, offset) => [scrollY, scrollY + e.getBoundingClientRect().top - offset],
        offset,
      )
      for (let i = 1; i <= 14; i++) {
        await f.evaluate(
          (y) => scrollTo({ top: y, behavior: 'instant' }),
          start + (end - start) * (0.5 - 0.5 * Math.cos((Math.PI * i) / 14)),
        )
        await shot(0.04)
      }
    }
    const ready = async () => {
      await el('.sf-preview .sf-btn:enabled').waitFor()
      await page.waitForTimeout(200)
    }
    await shot(1.7)
    await label('01　写下想卖的礼盒和售价')
    const txt = '中秋送礼，要有干贝，299元一盒，帮我做一套朋友圈推广素材'
    for (let i = 1; i < txt.length + 2; i += 2) {
      await el('.sf-compose textarea').fill(txt.slice(0, i))
      await shot(0.12)
    }
    await shot(1.35)
    await tap(el('.sf-compose .sf-btn'))
    await label('02　用可售库存搭配礼盒')
    await el('.sf-wait').waitFor()
    await shot(0.8)
    await ready()
    await page.waitForTimeout(800)
    await shot(2.5)
    await label('03　同一款礼盒，六种版式')
    for (const i of [2, 4, 0]) {
      await tap(el('.sf-styles button').nth(i))
      await ready()
      await shot(i === 0 ? 1.1 : 1.45)
    }
    await label('04　发之前，先看能配几盒')
    await scroll(el('.sf-options .sf-rule').first(), 45)
    await shot(1.6)
    await tap(el('.sf-rule .text').first())
    await shot(2.2)
    await label('05　朋友圈和群聊，各有一份')
    await scroll(el('.sf-price'), 175)
    await shot(2)
    await tap(el('.sf-rule').last().getByText('微信群话术'))
    await shot(1.6)
    await tap(el('.sf-rule .text').last())
    await shot(1.4)
    await label('06　下载海报，核对后再分享')
    await scroll(el('.sf-editor'), 0)
    const download = page.waitForEvent('download')
    await tap(el('.sf-preview .sf-btn'))
    await download
    await page.waitForTimeout(350)
    await shot(2.1)
    const images = await f.evaluate(() =>
      [2, 4, 0].map((i) => document.querySelectorAll('.sf-styles canvas')[i].toDataURL()),
    )
    images[2] = await el('.sf-preview canvas').evaluate((c) => c.toDataURL())
    await page.evaluate(async (images) => {
      document.querySelector('#last').style.display = 'block'
      await Promise.all(
        Array.from(document.querySelectorAll('#last img'), (img, i) => {
          img.src = images[i]
          return img.decode()
        }),
      )
    }, images)
    await shot(3.2)
    console.log(n, 'screens', duration.toFixed(2), 'seconds')
  } finally {
    await b.close()
  }
  fs.writeFileSync(movie + '/frames.txt', list + 'file ' + last + '\n')
  execFileSync(ffmpeg, [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    movie + '/frames.txt',
    '-vf',
    'fps=30,format=yuv420p',
    '-c:v',
    'libx264',
    '-preset',
    'fast',
    '-crf',
    '17',
    '-movflags',
    '+faststart',
    'promo/鲜潮演示.mp4',
  ])
  execFileSync(ffmpeg, [
    '-loglevel',
    'error',
    '-y',
    '-i',
    'promo/鲜潮演示.mp4',
    '-vf',
    'fps=1/2.5,scale=216:384,tile=5x3',
    '-frames:v',
    '1',
    '.cache/movie.jpg',
  ])
}
main().catch((e) => {
  console.error(e.message.slice(0, 500))
  process.exitCode = 1
})
