const fs = require('node:fs'),
  assert = require('node:assert/strict')
const { chromium } = require('playwright-core')
const qr = require('qrcode')
const sharp = require('sharp')
const read = require('jsqr')
const data = require('./messages.json')
const root = 'promo/v11',
  pub = root + '/01-可转发给商家',
  privateDir = root + '/02-自己留用'
const ref = 'https://seaflow-h5.active-moth-0679.chatgpt.site/'
const logo = uri('app/public/fish.svg', 'svg+xml')
function uri(f, t = 'png') {
  return 'data:image/' + t + ';base64,' + fs.readFileSync(f).toString('base64')
}
async function decode(buffer, expected) {
  const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const result = read(new Uint8ClampedArray(data), info.width, info.height, {
    inversionAttempts: 'dontInvert',
  })
  assert.equal(result?.data, expected)
}
async function main() {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--disable-background-networking'],
  })
  try {
    fs.mkdirSync(privateDir, { recursive: true })
    const page = await browser.newPage({ viewport: { width: 540, height: 720 }, deviceScaleFactor: 2 })
    const source = uri('.cache/v06/client/sample.jpg', 'jpeg')
    const wave = Array.from(
      { length: 32 },
      (_, i) =>
        '<path d="M-50 ' +
        (169 + i * 6) +
        ' Q 87 ' +
        (62 + i * 6) +
        ' 270 ' +
        (167 + i * 4) +
        ' T580 ' +
        (63 + i * 5) +
        '"/>',
    ).join('')
    for (const [i, item] of data.entries()) {
      const { id, name, headline, line, body } = item,
        link = ref + '?via=' + id
      assert.ok(require('../../mobile/channels.json').some((c) => c.id === id))
      const dir = pub + '/' + (i + 1) + '-' + name
      fs.mkdirSync(dir, { recursive: true })
      const file = dir + '/体验二维码.png'
      await qr.toFile(file, link, {
        margin: 4,
        scale: 22,
        errorCorrectionLevel: 'M',
        color: { dark: '#052f2a', light: '#ffffff' },
      })
      await decode(file, link)
      const code = uri(file),
        sample = uri('promo/v06/poster-' + [0, 2, 0, 2, 1][i] + '.png')
      const text = body + (id === 'moments' || id === 'store' ? '' : '\n\n' + link)
      fs.writeFileSync(dir + '/' + (id === 'store' ? '现场话术' : '微信文案') + '.txt', text + '\n')
      const cta = id === 'store' ? '微信扫一扫，现场试做' : '长按二维码，试做一张'
      const title = i === 0 ? '拍张干货照，' : headline
      const html = `<!doctype html><meta charset=utf-8><style>
 *{box-sizing:border-box}body{margin:0;background:#fcf6e9;color:#073f38;font-family:"PingFang SC",sans-serif;width:540px;height:720px;overflow:hidden}
 header{display:flex;align-items:center;gap:8px;margin:0 32px;height:76px;border-bottom:1px solid #d6cfba}header img{width:35px;height:35px;border-radius:50%;background:#024a40;padding:3px}
 header b{font:900 23px "Songti SC"}header i{font:bold 10px Arial;letter-spacing:2px}header span{font-size:15px;margin-left:auto;font-weight:600;letter-spacing:1.5px}
 .head{margin:16px 32px 0;position:relative;z-index:3}
 h1,h2{margin:0;line-height:1.15;font-family:"Songti SC",serif;font-weight:900;font-size:46px;letter-spacing:1px}
 h2{margin-top:3px;color:#ab4223;font-size:47px} .tag{font-size:18px;letter-spacing:1px;margin-top:10px}
 .wave{position:absolute;top:212px;width:540px;height:350px;left:0}
 .work{position:absolute;z-index:3;top:247px;left:276px;width:212px;transform:rotate(4deg);box-shadow:0 11px 20px #502e1729,0 0 0 5px white}
 .raw{position:absolute;z-index:1;top:266px;left:44px;background:white;padding:7px 7px 0;width:158px;transform:rotate(-7deg);box-shadow:0 7px 16px #4a361623;text-align:center}
 .raw img{width:100%;display:block}
 .raw b{font:700 16px "Kaiti SC";display:block;line-height:32px;letter-spacing:2px}
 .flow{position:absolute;left:195px;top:301px}
 .copy{position:absolute;z-index:4;top:423px;left:29px;width:227px;padding:10px 13px;background:#fff;border:1px solid #e5dfd0;box-shadow:0 5px 13px #5b392013;border-radius:3px 17px 17px 17px;font-size:16px;line-height:1.5;color:#1e4238}
 .copy b{display:flex;gap:6px;align-items:center;font-size:14px;color:#ad4326;letter-spacing:1px;margin-bottom:4px}
 .copy b:before{content:'';width:6px;height:6px;border-radius:50%;background:#d67442}
 footer{position:absolute;bottom:0;left:0;background:#06493f;color:#fff7df;width:100%;height:168px;display:flex;align-items:center;padding:0 24px 0 32px;justify-content:space-between}
 footer img{width:148px;height:148px;border-radius:7px}footer h3{font-size:26px;margin:0 0 7px;letter-spacing:.5px;color:#ffdc97}
 footer p{margin:0;font-size:17px;line-height:1.65}footer small{display:block;font-size:12px;color:#c9e2d5;margin-top:9px}
 </style>
 <header><img src="${logo}"><b>鲜潮</b><i>SEAFLOW</i><span>海产干货商家试用</span></header>
 <div class="head"><h1>${title}</h1><h2>${line}</h2><div class="tag">用自己的照片，AI 帮你排版写文案</div></div>
 <svg class="wave" viewBox="0 0 540 350" fill=none stroke="#2b8676" stroke-opacity=".20" stroke-width=".85">${wave}</svg>
 <div class="raw"><img src="${source}"><b>一张干贝照</b></div>
 <svg class="flow" width="72" height="84" viewBox="0 0 72 84"><path d="M9 45 Q29 3 65 28 L51 26 M65 28 L60 14" stroke="#b84623" fill="none" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
 <img class="work" src="${sample}"><div class="copy"><b>朋友圈文案示例</b>今晚煮粥，加几颗干贝。<br>泡软撕成丝，鲜味进了粥。<br>想看近照，私信我。</div>
 <footer><div><h3>${cta}</h3><p>不用安装，也不用注册<br>选张自家货照，核对品名就能做</p><small>干贝为合成示例图　·　发布前请核对内容</small></div><img src="${code}"></footer>`
      await page.setContent(html)
      await page.evaluate(async () => {
        await Promise.all(Array.from(document.images, (i) => i.decode()))
        await document.fonts.ready
      })
      const layout = await page.evaluate(() =>
        ['h1', 'h2', '.tag', '.copy', '.work', 'footer h3'].map((s) => {
          const r = document.querySelector(s).getBoundingClientRect()
          return [s, Math.round(r.bottom), Math.round(r.height)]
        }),
      )
      const poster = dir + '/试用海报.jpg'
      const full = await page.screenshot({ type: 'jpeg', quality: 95, path: poster })
      await decode(full, link)
      for (const width of [720, 390])
        await decode(await sharp(full).resize(width).jpeg({ quality: 73 }).toBuffer(), link)
      await page.screenshot({ path: 'evidence/promo11/' + id + '.png', scale: 'css' })
      item.link = link
      item.text = text
      item.poster = uri(poster, 'jpeg')
      item.qr = code
      console.log('PASS', id, JSON.stringify(layout), link)
    }
    fs.writeFileSync(
      privateDir + '/各渠道入口.txt',
      data.map((d) => d.name + '\n' + d.link).join('\n\n') + '\n',
    )
    const replies = require('./replies.json')
    fs.writeFileSync(
      privateDir + '/回访与反馈话术.txt',
      replies.map((r) => '【' + r[0] + '】\n' + r[1]).join('\n\n') + '\n',
    )
    if (fs.existsSync('scripts/promo11/desk.html'))
      fs.writeFileSync(
        privateDir + '/邀请与回访助手.html',
        fs
          .readFileSync('scripts/promo11/desk.html', 'utf8')
          .replace('##LOGO##', logo)
          .replace('/*CHANNELS*/[]', () => JSON.stringify(data))
          .replace('/*REPLIES*/[]', () => JSON.stringify(replies)),
      )
  } finally {
    await browser.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
